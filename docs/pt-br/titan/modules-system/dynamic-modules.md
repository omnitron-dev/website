---
sidebar_position: 2
id: "pt-br/titan/modules-system/dynamic-modules"
slug: "/pt-br/docs/titan/modules-system/dynamic-modules"
title: "Módulos dinâmicos"
description: "Módulos que recebem configuração — forRoot, forFeature, factories assíncronas."
locale: "pt-br"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "9cd1e09fcb47e308"
---

# Módulos dinâmicos {#dynamic-modules}

Um módulo dinâmico é um módulo produzido por uma função. Use-o quando
os providers do módulo dependerem de configurações fornecidas pelo chamador.

## A estrutura {#the-shape}

Um módulo dinâmico retorna um descritor `DynamicModule`:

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

Um `DynamicModule` é um valor em tempo de execução; o decorator estático `@Module({})`
na classe existe apenas para que a classe seja reconhecida como um
módulo.

## `forRoot` vs `forFeature` {#forroot-vs-forfeature}

Uma convenção amplamente seguida:

- **`forRoot(options)`** — chamado uma vez por aplicação, no módulo raiz.
  Configura o módulo globalmente.
- **`forFeature(options)`** — chamado múltiplas vezes. Retorna uma
  fatia específica de recurso, com escopo limitado ao módulo importador.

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

Nem todo módulo dinâmico precisa de ambos. Apenas `forRoot` já basta para a maioria dos
casos.

## Módulos dinâmicos assíncronos — `forRootAsync` {#async-dynamic-modules--forrootasync}

Use quando a própria configuração vier de fontes assíncronas (um serviço
remoto de configuração, um gerenciador de segredos, um arquivo específico de ambiente):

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

Lado do chamador:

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

A função `useFactory` é chamada uma vez durante a inicialização com as
dependências de `inject` resolvidas. O que quer que ela retorne se torna o valor vinculado
a `CACHE_OPTIONS`.

## Módulos globais {#global-modules}

Definir `global: true` em um `DynamicModule` torna suas exportações visíveis
para todos os módulos da aplicação, sem necessidade de `imports`:

```typescript
return {
  module: ConfigModule,
  providers: [ConfigService],
  exports: [ConfigService],
  global: true,
};
```

Use com moderação — módulos globais são infraestrutura do framework
(`ConfigModule`, `LoggerModule`). Módulos de domínio devem exigir
importações explícitas.

## Compondo opções entre chamadas `forRoot` {#composing-options-across-forroot-calls}

Alguns módulos precisam de composição (por exemplo, múltiplos segredos JWT, múltiplas
conexões de banco de dados). O padrão é `forRoot` uma vez e `forFeature`
várias vezes:

```typescript
DatabaseModule.forRoot({ default: 'postgres' })

DatabaseModule.forFeature({ name: 'analytics', dialect: 'clickhouse' })
DatabaseModule.forFeature({ name: 'reports',   dialect: 'sqlite'     })
```

Normalmente, a implementação:

- `forRoot` registra a conexão *padrão* e o registro de
  conexões.
- `forFeature` registra uma conexão *adicional* no registro
  e expõe um serviço com escopo de recurso que a utiliza.

## Criando um módulo dinâmico {#authoring-a-dynamic-module}

Um modelo canônico:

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

Esse modelo escala: todo módulo do ecossistema em `@omnitron-dev/titan-*`
é construído a partir do mesmo esqueleto.

> **Helpers de módulo e provider com segurança de tipos:** `@omnitron-dev/titan/nexus` também
> exporta `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider` e `ModuleBuilder` / `moduleBuilder` para construir
> arrays de providers e módulos dinâmicos fortemente tipados sem boilerplate manual.

## Antipadrões {#anti-patterns}

- **Configuração em constantes no nível de módulo.** Se o seu módulo lê
  `process.env.X` no momento do carregamento do arquivo, você perde a configurabilidade
  que os módulos dinâmicos oferecem. Leia a configuração dentro de `forRoot` (para que o
  chamador possa sobrescrever) ou por meio do `ConfigService`.
- **Mutar opções após `forRoot`.** As opções se tornam um provider `useValue`;
  elas são congeladas no momento do registro. Para alterar a configuração,
  use o hot-reload do módulo de [Configuração](../configuration/overview.md).
- **Misturar as semânticas de `forRoot` e `forFeature`.** Se o seu módulo
  não precisa de configuração com escopo de recurso, não invente um
  `forFeature` — isso aumenta a superfície da API sem nenhum benefício.
