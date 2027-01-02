---
sidebar_position: 2
id: "pt-br/titan/modules-system/dynamic-modules"
slug: "/pt-br/docs/titan/modules-system/dynamic-modules"
title: "Módulos Dinâmicos"
description: "Módulos que recebem configuração — forRoot, forFeature e factories assíncronas."
locale: "pt-br"
canonicalId: "titan/modules-system/dynamic-modules"
canonicalSha256: "e82eba5fdb790f86"
---

# Módulos Dinâmicos {#dynamic-modules}

Um módulo dinâmico é um módulo produzido por uma função. Use-os quando
os provedores do módulo dependerem da configuração fornecida por quem o chama.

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
  fatia específica de recurso, com escopo limitado ao módulo que o importa.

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

Nem todo módulo dinâmico precisa de ambos. Apenas `forRoot` é suficiente para a maioria
dos casos.

## Módulos dinâmicos assíncronos — `forRootAsync` {#async-dynamic-modules--forrootasync}

Use quando a própria configuração vier de fontes assíncronas (um serviço
remoto de configuração, um gerenciador de segredos ou um arquivo específico de ambiente):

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

Do lado de quem chama:

```typescript
@Module({
  imports: [
    CacheModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [CONFIG_SERVICE_TOKEN],
      useFactory: (config: ConfigService) => ({
        tier: config.get('cache.tier'),
        max:  config.get('cache.max'),
      }),
    }),
  ],
})
export class AppModule {}
```

A função `useFactory` é chamada uma vez durante a inicialização com as dependências de
`inject` resolvidas. O que ela retornar se torna o valor vinculado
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

Use com moderação — módulos globais são para infraestrutura do framework
(`ConfigModule`, `LoggerModule`). Módulos de domínio devem exigir
importações explícitas.

## Compondo opções entre chamadas `forRoot` {#composing-options-across-forroot-calls}

Alguns módulos declaram recursos nomeados juntos em `forRoot` e vinculam
fatias de recursos em `forFeature`. No `DatabaseModule`, múltiplas conexões
nomeadas são declaradas em `forRoot({ connections })` (os dialetos suportados
são `'postgres'`, `'mysql'` e `'sqlite'`), enquanto `forFeature([...])`
registra classes `@Repository` associadas a essas conexões:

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

A implementação geralmente funciona assim:

- `forRoot` registra a conexão *padrão* (e quaisquer conexões nomeadas)
  no registro de conexões.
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

Esse modelo escala bem: todo módulo do ecossistema em `@omnitron-dev/titan-*`
é construído a partir do mesmo esqueleto.

> **Auxiliares de provedores e módulos com tipagem segura:** `@omnitron-dev/titan/nexus` também
> exporta `defineFactory`, `defineClass`, `defineValue`, `defineExisting`,
> `defineProviders`, `createAsyncOptionsProvider`, `createServiceProvider`,
> `createAliasProvider` e `ModuleBuilder` / `moduleBuilder` para construir
> arrays de provedores e módulos dinâmicos fortemente tipados sem boilerplate manual.

## Antipadrões {#anti-patterns}

- **Configuração em constantes no nível do módulo.** Se o seu módulo lê
  `process.env.X` no momento do carregamento do arquivo, você perde a configurabilidade
  que os módulos dinâmicos oferecem. Leia a configuração dentro de `forRoot` (para que
  quem chama possa sobrescrevê-la) ou por meio do `ConfigService`.
- **Mutar opções após `forRoot`.** As opções se tornam um provedor `useValue`;
  elas são congeladas no momento do registro. Para alterar a configuração,
  use o hot-reload do módulo de [Configuração](../configuration/overview.md).
- **Misturar as semânticas de `forRoot` e `forFeature`.** Se o seu módulo
  não precisa de configuração com escopo de recurso, não invente um
  `forFeature` — isso aumenta a superfície da API sem nenhum benefício.
