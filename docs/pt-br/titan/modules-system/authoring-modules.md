---
sidebar_position: 4
id: "pt-br/titan/modules-system/authoring-modules"
slug: "/pt-br/docs/titan/modules-system/authoring-modules"
title: "Criando um módulo"
description: "Como criar, empacotar e publicar um módulo Titan para compartilhar com a comunidade."
locale: "pt-br"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "55a4b1dbad4d9ab9"
---

# Criando um módulo {#authoring-a-module}

Esta é a receita canônica para construir um módulo Titan. Todo
pacote oficial `titan-*` é construído a partir deste modelo, e qualquer
módulo da comunidade que valha a pena adotar segue o mesmo formato.

O objetivo é **um módulo que se pareça e se comporte como um oficial**:
opções de `forRoot` tipadas, serviços cientes do ciclo de vida, tokens exportados,
documentado no mesmo formato e pronto para ser incorporado a uma aplicação
existente sem surpresas.

## O que significa "um módulo" no Titan {#what-a-module-means-in-titan}

Um módulo é uma classe com um decorator `@Module` que:

1. **Declara providers** — serviços com os quais ele contribui para o contêiner.
2. **Declara exports** — providers visíveis para quem importa o módulo.
3. **Opcionalmente fornece um `forRoot` (e `forRootAsync`)** como factory
   estática que retorna um `DynamicModule`, configurando seus providers
   a partir das opções fornecidas pelo chamador.

Esse padrão permite que cada aplicação Titan componha seu conjunto de módulos
com a configuração de que precisa — mesmo código, bindings diferentes.

## Esqueleto do pacote {#package-skeleton}

Comece por esta estrutura:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — a classe @Module + forRoot
  - `foo.service.ts` — serviço principal exposto aos consumidores
  - `foo.types.ts` — tipos públicos (opções, interfaces)
  - `foo.tokens.ts` — tokens de DI para cada exportação
  - `foo.decorators.ts` — opcional: decorators, se necessário
  - `index.ts` — barrel público
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### Essenciais do `package.json` {#packagejson-essentials}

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

**Sempre** declare `@omnitron-dev/titan` como uma `peerDependency` —
nunca como uma dependência comum. Caso contrário, o consumidor acaba com
duas cópias do framework e a DI quebra silenciosamente.

## Passo 1 — defina a interface de opções {#step-1--define-the-options-interface}

O `forRoot` de todo módulo aceita um único objeto de opções. Coloque a
interface em `*.types.ts`:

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

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

Nomenclatura convencional:

- Nome da interface = `I` + nome do módulo + `ModuleOptions`
- Variante assíncrona = o mesmo + `Async`
- Cada campo documentado com JSDoc
- Campos opcionais terminam em `?`; campos obrigatórios não

## Passo 2 — defina os tokens de DI {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

Os tokens ficam em seu próprio arquivo para que os consumidores possam importá-los sem
arrastar a implementação junto.

## Passo 3 — escreva o serviço {#step-3--write-the-service}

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
      this.logger.debug('fetch', { path });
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

**Convenções principais:**

- `@Injectable()` para que o contêiner possa resolvê-lo.
- Injete o conjunto de opções por meio do token dedicado; **nunca**
  injete `IFooModuleOptions` diretamente.
- Injete o logger para que os consumidores possam ver o que seu módulo está fazendo.
- Implemente os hooks de ciclo de vida de provider (`OnInit`, `OnDestroy` / `dispose`) em
  seus serviços caso eles mantenham recursos, e os hooks de módulo (`onStart`, `onStop`)
  em sua classe `@Module` (`IModule`) quando o módulo gerenciar ciclos de vida externos.

## Passo 4 — escreva a classe do módulo {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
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
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

**`@Module({})` é intencionalmente vazio** na classe — os métodos
`forRoot`/`forRootAsync` produzem um `DynamicModule` em tempo de
chamada contendo a lista real de providers.

## Passo 5 — escreva o barrel público {#step-5--write-the-public-barrel}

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

Exporte apenas o que é realmente público. Helpers internos permanecem sem exportação.

## Passo 6 — escreva o README voltado ao consumidor {#step-6--write-the-consumer-facing-readme}

O README é o contrato público. Use este esqueleto (o mesmo
formato que todo módulo oficial utiliza):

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

## Opcional — padrões de opções assíncronas {#optional--async-options-patterns}

Para módulos cujas opções precisam ser carregadas a partir do `ConfigModule` ou de
outra fonte assíncrona, o `forRootAsync` suporta várias factories:

### `useFactory` (mais comum) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — para factories com suas próprias dependências {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — quando a classe factory já é fornecida {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## Opcional — decorators {#optional--decorators}

Se o seu módulo se beneficiar de um decorator (por exemplo, `@FooCache`,
`@FooLog`), coloque-o em `src/foo.decorators.ts`:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

Ou, para decorators em nível de método, siga o padrão `createMethodInterceptor`
de `@omnitron-dev/titan/decorators`.

## Opcional — indicador de saúde {#optional--health-indicator}

Se o seu módulo se comunica com uma dependência externa, inclua um indicador
de saúde para que os consumidores possam registrá-lo com o
[`titan-health`](../modules/health.mdx):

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

Exporte-o como `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`.

## Lista de verificação de convenções do módulo {#module-conventions-checklist}

Quando seu módulo estiver pronto para ser compartilhado, verifique:

- [ ] `@omnitron-dev/titan` é uma `peerDependency` (não `dependency`)
- [ ] A classe do módulo se chama `TitanFooModule` (segue a nomenclatura oficial)
- [ ] `forRoot(options)` retorna `DynamicModule` com `providers` / `exports`
  explícitos
- [ ] `forRootAsync(options)` existe caso as opções possam vir de outro módulo
- [ ] Toda exportação pública está em `index.ts`; nada vaza por meio de
  importações profundas
- [ ] Todo token de DI é tipado (`createToken<T>(name)`)
- [ ] O serviço principal possui `@Injectable()`
- [ ] Hooks de ciclo de vida (`onInit` / `onDestroy` em providers; `onStart` /
  `onStop` em classes `@Module`) implementados onde o estado exigir
- [ ] A interface de opções está totalmente documentada com JSDoc
- [ ] O README segue o formato dos módulos oficiais
- [ ] Indicador de saúde exportado se o módulo possuir uma dependência externa
- [ ] A suíte de testes cobre o caminho feliz + ciclo de vida + casos de erro

## Publicação {#publishing}

Inspecione o conteúdo do pacote antes de publicar seu próprio módulo. Escolha um registro onde você controle o escopo. Os [leitores do Omnitron](../../getting-started/package-registry.md#access) têm apenas acesso de download.

```bash
pnpm build
npm pack --dry-run
```

Para inclusão na documentação do Titan:

1. Adicione uma entrada em [Módulos da Comunidade](../modules/community.mdx)
   com a URL do pacote + o propósito em uma linha.
2. Abra um PR contra `omnitron-dev/omni` referenciando seu repositório,
   o compromisso de manutenção e links para documentação / testes.

## Exemplo prático — `titan-foo` completo {#worked-example--complete-titan-foo}

Juntando tudo:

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

Consumidor:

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

Um consumidor que usa o seu módulo não deve conseguir distinguir se ele é
oficial ou da comunidade. Esse é o padrão de qualidade.

## Veja também {#see-also}

- [Sistema de módulos / Definindo módulos](./defining-modules.md) — fundamentos
  de módulos
- [Sistema de módulos / Módulos dinâmicos](./dynamic-modules.md) —
  padrões de `forRoot` / `forRootAsync`
- [Módulos da comunidade](../modules/community.mdx) — como registrar
  seu módulo no catálogo
- [Testes / Módulos](../testing/modules.md) — escreva testes para o seu
  módulo nos quais os consumidores possam confiar
