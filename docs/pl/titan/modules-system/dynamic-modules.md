---
sidebar_position: 2
id: "pl/titan/modules-system/dynamic-modules"
slug: "/pl/docs/titan/modules-system/dynamic-modules"
title: "Moduły dynamiczne"
description: "Moduły przyjmujące konfigurację — forRoot, forFeature, asynchroniczne fabryki."
locale: "pl"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e9197e46911211b8"
---

# Moduły dynamiczne {#dynamic-modules}

Moduł dynamiczny to moduł tworzony przez funkcję. Używaj ich, gdy
dostawcy modułu zależą od konfiguracji przekazanej przez wywołującego.

## Struktura {#the-shape}

Moduł dynamiczny zwraca deskryptor `DynamicModule`:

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

`DynamicModule` to wartość czasu wykonania; statyczny dekorator `@Module({})`
na klasie służy wyłącznie temu, aby klasa została rozpoznana jako moduł.

## `forRoot` a `forFeature` {#forroot-vs-forfeature}

Powszechnie stosowana konwencja:

- **`forRoot(options)`** — wywoływana raz na aplikację, w module głównym.
  Konfiguruje moduł globalnie.
- **`forFeature(options)`** — wywoływana wielokrotnie. Zwraca wycinek
  specyficzny dla danej funkcji, o zasięgu ograniczonym do importującego
  modułu.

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

Nie każdy moduł dynamiczny potrzebuje obu metod. W większości przypadków
w zupełności wystarcza samo `forRoot`.

## Asynchroniczne moduły dynamiczne — `forRootAsync` {#async-dynamic-modules--forrootasync}

Stosuj, gdy sama konfiguracja pochodzi ze źródeł asynchronicznych (zdalna
usługa konfiguracji, menedżer sekretów, plik zależny od środowiska):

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

Po stronie wywołującego:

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

Funkcja `useFactory` jest wywoływana jednokrotnie podczas uruchamiania aplikacji
z rozwiązanymi zależnościami z `inject`. Wartość, którą zwróci, zostaje
powiązana z `CACHE_OPTIONS`.

## Moduły globalne {#global-modules}

Ustawienie `global: true` w deskryptorze `DynamicModule` sprawia, że jego
eksporty są widoczne dla każdego modułu w aplikacji bez konieczności
dodawania go do `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Używaj oszczędnie — moduły globalne stanowią infrastrukturę frameworka
(`ConfigModule`, `LoggerModule`). Moduły domenowe powinny wymagać jawnych
importów.

## Komponowanie opcji pomiędzy wywołaniami `forRoot` {#composing-options-across-forroot-calls}

Niektóre moduły wymagają kompozycji (np. wiele sekretów JWT, wiele
połączeń z bazą danych). Wzorzec polega na jednokrotnym wywołaniu `forRoot`
i wielokrotnym `forFeature`:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Implementacja zazwyczaj działa następująco:

- `forRoot` rejestruje *domyślne* połączenie oraz rejestr połączeń.
- `forFeature` rejestruje *dodatkowe* połączenie w rejestrze i udostępnia
  usługę o zasięgu ograniczonym do danej funkcji, która z niego korzysta.

## Tworzenie modułu dynamicznego {#authoring-a-dynamic-module}

Kanoniczny szablon:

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

Ten szablon dobrze się skaluje: każdy moduł ekosystemu w `@omnitron-dev/titan-*`
jest zbudowany na bazie tego samego szkieletu.

## Antywzorce {#anti-patterns}

- **Konfiguracja w stałych na poziomie modułu.** Jeśli Twój moduł odczytuje
  `process.env.X` podczas ładowania pliku, tracisz konfigurowalność, którą
  zapewniają moduły dynamiczne. Odczytuj konfigurację wewnątrz `forRoot`
  (aby wywołujący mógł ją nadpisać) lub poprzez `ConfigService`.
- **Mutowanie opcji po wywołaniu `forRoot`.** Opcje stają się dostawcą
  `useValue` i są zamrażane w momencie rejestracji. Aby zmienić konfigurację,
  użyj przeładowywania w locie z modułu [Konfiguracja](../configuration/overview.md).
- **Mieszanie semantyki `forRoot` i `forFeature`.** Jeśli Twój moduł nie
  potrzebuje konfiguracji o zasięgu funkcji, nie wymyślaj metody `forFeature`
  — powiększa to powierzchnię API bez żadnych korzyści.
