---
sidebar_position: 2
id: "pl/titan/modules-system/dynamic-modules"
slug: "/pl/docs/titan/modules-system/dynamic-modules"
title: "Moduły dynamiczne"
description: "Moduły przyjmujące konfigurację — forRoot, forFeature i fabryki asynchroniczne."
locale: "pl"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "284b7e07cbc9ec47"
---

# Moduły dynamiczne {#dynamic-modules}

Moduł dynamiczny to moduł tworzony przez funkcję. Używaj ich wtedy, gdy
dostawcy modułu zależą od konfiguracji dostarczanej przez wywołującego.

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

`DynamicModule` jest wartością czasu wykonania; statyczny dekorator
`@Module({})` na klasie znajduje się tam wyłącznie po to, aby klasa
została rozpoznana jako moduł.

## `forRoot` a `forFeature` {#forroot-vs-forfeature}

Powszechnie stosowana konwencja:

- **`forRoot(options)`** — wywoływana raz na aplikację, w module głównym.
  Konfiguruje moduł globalnie.
- **`forFeature(options)`** — wywoływana wielokrotnie. Zwraca wycinek
  specyficzny dla danej funkcji, ograniczony zakresem do importującego modułu.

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

Nie każdy moduł dynamiczny potrzebuje obu metod. W większości przypadków
samo `forRoot` w zupełności wystarcza.

## Asynchroniczne moduły dynamiczne — `forRootAsync` {#async-dynamic-modules--forrootasync}

Używaj tej metody, gdy sama konfiguracja pochodzi ze źródeł asynchronicznych
(zdalna usługa konfiguracyjna, menedżer sekretów, plik specyficzny dla środowiska):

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

Funkcja `useFactory` jest wywoływana raz podczas rozruchu z rozwiązanymi
zależnościami `inject`. Wartość, którą zwróci, zostaje powiązana z
`CACHE_OPTIONS`.

## Moduły globalne {#global-modules}

Ustawienie `global: true` na `DynamicModule` sprawia, że jego eksporty
są widoczne dla każdego modułu w aplikacji, bez konieczności dodawania `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Używaj oszczędnie — moduły globalne stanowią infrastrukturę frameworka
(`ConfigModule`, `LoggerModule`). Moduły domenowe powinny wymagać
jawnych importów.

## Łączenie opcji między wywołaniami `forRoot` {#composing-options-across-forroot-calls}

Niektóre moduły deklarują nazwane zasoby razem w `forRoot` i wiążą
wycinki funkcjonalne w `forFeature`. W przypadku `DatabaseModule` wiele nazwanych
połączeń deklaruje się w `forRoot({ connections })` (obsługiwane dialekty
to `'postgres'`, `'mysql'` oraz `'sqlite'`), natomiast `forFeature([...])`
rejestruje klasy `@Repository` względem tych połączeń:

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

Implementacja zazwyczaj działa następująco:

- `forRoot` rejestruje *domyślne* połączenie (oraz wszelkie nazwane połączenia)
  w rejestrze połączeń.
- `forFeature` rejestruje *dodatkowe* połączenie w rejestrze i udostępnia
  usługę o zakresie ograniczonym do danej funkcji, która z niego korzysta.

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
jest zbudowany według tego samego szkieletu.

> **Bezpieczne typowo pomocniki dla dostawców i modułów:** `@omnitron-dev/titan/nexus`
> eksportuje również `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider` oraz `ModuleBuilder` / `moduleBuilder` do budowania
> silnie typowanych tablic dostawców i modułów dynamicznych bez ręcznego kodu szablonowego.

## Antywzorce {#anti-patterns}

- **Konfiguracja w stałych na poziomie modułu.** Jeśli Twój moduł odczytuje
  `process.env.X` w momencie ładowania pliku, tracisz konfigurowalność,
  którą zapewniają moduły dynamiczne. Odczytuj konfigurację wewnątrz `forRoot`
  (aby wywołujący mógł ją nadpisać) lub poprzez `ConfigService`.
- **Mutowanie opcji po `forRoot`.** Opcje stają się dostawcą `useValue`;
  są zamrażane w momencie rejestracji. Aby zmienić konfigurację,
  użyj funkcji hot-reload modułu [Konfiguracja](../configuration/overview.md).
- **Mieszanie semantyki `forRoot` i `forFeature`.** Jeśli Twój moduł
  nie potrzebuje konfiguracji ograniczonej zakresem do funkcji, nie wymyślaj
  `forFeature` — powiększa to powierzchnię API bez żadnej korzyści.
