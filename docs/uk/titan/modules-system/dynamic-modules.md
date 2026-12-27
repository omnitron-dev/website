---
sidebar_position: 2
id: "uk/titan/modules-system/dynamic-modules"
slug: "/uk/docs/titan/modules-system/dynamic-modules"
title: "Динамічні модулі"
description: "Модулі, що приймають конфігурацію — forRoot, forFeature, асинхронні фабрики."
locale: "uk"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# Динамічні модулі {#dynamic-modules}

Динамічний модуль — це модуль, створений функцією. Використовуйте їх, коли
провайдери модуля залежать від конфігурації, яку передає сторона виклику.

## Структура {#the-shape}

Динамічний модуль повертає дескриптор `DynamicModule`:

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

`DynamicModule` — це значення часу виконання; статичний декоратор `@Module({})`
на класі потрібен лише для того, щоб клас розпізнавався як модуль.

## `forRoot` проти `forFeature` {#forroot-vs-forfeature}

Загальноприйнята домовленість:

- **`forRoot(options)`** — викликається один раз на весь застосунок у кореневому модулі.
  Налаштовує модуль глобально.
- **`forFeature(options)`** — викликається багато разів. Повертає
  зріз для конкретної функціональності, обмежений модулем, що його імпортує.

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

Не кожному динамічному модулю потрібні обидва методи. У більшості випадків
достатньо самого лише `forRoot`.

## Асинхронні динамічні модулі — `forRootAsync` {#async-dynamic-modules--forrootasync}

Використовуйте, коли сама конфігурація надходить з асинхронних джерел (віддаленого
сервісу конфігурації, менеджера секретів, файлу для певного середовища):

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

На стороні виклику:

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

Функція `useFactory` викликається один раз під час завантаження з розв'язаними
залежностями з `inject`. Усе, що вона повертає, стає значенням, прив'язаним
до `CACHE_OPTIONS`.

## Глобальні модулі {#global-modules}

Встановлення `global: true` у `DynamicModule` робить його експорти видимими
для кожного модуля в застосунку без необхідності додавати їх в `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Використовуйте ощадливо — глобальні модулі призначені для інфраструктури фреймворку
(`ConfigModule`, `LoggerModule`). Доменні модулі повинні вимагати явного імпорту.

## Компонування параметрів між викликами `forRoot` {#composing-options-across-forroot-calls}

Деякі модулі потребують композиції (наприклад, кілька секретів JWT або кілька
підключень до бази даних). Для цього використовується патерн: `forRoot` один раз,
`forFeature` багато разів:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Зазвичай реалізація працює так:

- `forRoot` реєструє *типове* підключення та реєстр підключень.
- `forFeature` реєструє *додаткове* підключення в реєстрі
  та надає сервіс у межах функціонального модуля, який його використовує.

## Створення динамічного модуля {#authoring-a-dynamic-module}

Канонічний шаблон:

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

Цей шаблон добре масштабується: кожен модуль екосистеми в `@omnitron-dev/titan-*`
побудований за тим самим каркасом.

## Антипатерни {#anti-patterns}

- **Конфігурація в константах рівня модуля.** Якщо ваш модуль зчитує
  `process.env.X` під час завантаження файлу, ви втрачаєте гнучкість налаштування,
  яку дають динамічні модулі. Зчитуйте конфігурацію всередині `forRoot` (щоб
  сторона виклику могла її перевизначити) або через `ConfigService`.
- **Зміна параметрів після `forRoot`.** Параметри стають провайдером
  `useValue`; вони фіксуються під час реєстрації. Щоб змінювати конфігурацію,
  використовуйте гаряче перезавантаження модуля [Конфігурації](../configuration/overview.md).
- **Змішування семантик `forRoot` і `forFeature`.** Якщо вашому модулю
  не потрібна конфігурація в межах функціонального модуля, не вигадуйте
  `forFeature` — це лише розширює API без жодної користі.
