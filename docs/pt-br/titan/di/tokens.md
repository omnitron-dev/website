---
sidebar_position: 4
id: "pt-br/titan/di/tokens"
slug: "/pt-br/docs/titan/di/tokens"
title: "Tokens de injeção"
description: "Classe, símbolo, múltiplo, lazy, assíncrono, opcional, configuração e stream — a família de tokens."
locale: "pt-br"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Tokens {#tokens}

Um token é a chave que o container usa para localizar um provedor. O Nexus
oferece uma família rica de construtores de tokens para diferentes casos de uso.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Interface do token {#token-interface}

Todo token implementa:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

A propriedade fantasma `type?: T` carrega o tipo do valor para verificação
em tempo de compilação; em tempo de execução, os tokens são comparados por
igualdade de referência (identidade = símbolo `id`).

## Tipos de tokens {#token-kinds}

### Token de classe — a própria classe {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Quando você tem uma classe concreta, a classe **é** o token. Essa é a
forma idiomática para classes de serviço.

### Token de símbolo — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

O nome é tanto um rótulo de depuração **quanto** a chave no registro: `createToken`
faz cache por nome em um registro global ao processo, portanto duas chamadas
`createToken('Logger')` (sem metadados) retornam a **mesma** instância de token.
Os tokens continuam sendo comparados pela identidade do `symbol` em tempo de
execução — o registro apenas garante que a identidade seja compartilhada para um
determinado nome.

Use para: interfaces, conjuntos de configuração e tipos de terceiros.

### Multi-token — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Use para: registro de plugins, cadeias de middleware e validadores. Consulte
[Multi-injeção](./multi-injection.md).

### Token opcional — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` diferencia esses tokens em tempo de execução.

### Token lazy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Marca o token como lazy (`isLazy: true`); combine-o com
`container.resolveLazy(AUTH)` para adiar a construção até o primeiro uso.
Útil para quebrar grafos de importação circulares. Consulte
[Dependências circulares](./circular-dependencies.md).

### Token assíncrono — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Token de configuração — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Um token tipado especificamente para conjuntos de configuração. O módulo
`@omnitron-dev/titan/module/config` usa esses tokens internamente.

### Token de stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Um token para valores em streaming (iteráveis assíncronos). Usado em padrões
avançados nos quais o provedor produz dados continuamente.

### Token com escopo — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Embute um escopo padrão no token; provedores registrados com ele herdam
o escopo, a menos que seja explicitamente sobrescrito.

## Helper de classe → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Útil quando você precisa repassar o token (logs, mensagens de erro)
sem precisar derivá-lo novamente a partir da classe.

## Injetando tokens {#injecting-tokens}

Em uma classe, use `@Inject(TOKEN)` para tokens que não são de classe:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Tokens de classe não precisam de `@Inject` — o Titan usa os metadados de
construtor emitidos pelo TypeScript. Tokens baseados em símbolo sempre
precisam de `@Inject`, pois o TypeScript não consegue emiti-los.

## Unicidade de tokens {#token-uniqueness}

Os tokens são comparados pela identidade do `symbol` em tempo de execução, e
`createToken` sustenta essa identidade com um registro global ao processo
indexado por nome: duas chamadas `createToken('Logger')` (sem metadados)
retornam o **mesmo** token. Passar metadados ignora o cache e gera um novo
token não armazenado em cache.

Para maior clareza, continue declarando um token compartilhado uma única vez
em um módulo compartilhado e importando-o em todos os lugares, em vez de
depender do registro por nome para conciliar tokens criados de forma
independente.

## Convenções de nomenclatura de tokens {#token-naming-conventions}

| Convenção           | Exemplo                                 |
| ------------------- | --------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`          |
| Nome descritivo     | `'Logger'`, `'DatabasePool'`            |
| Sufixo `_TOKEN`     | `LOGGER_TOKEN` (módulos do ecossistema) |
| Sufixo `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`       |

Módulos do ecossistema (`titan-cache`, `titan-redis`, etc.) usam o sufixo
`_TOKEN` de forma consistente para seus tokens exportados.

## Antipadrões {#anti-patterns}

- **Tokens em string.** Alguns frameworks de DI aceitam `'logger'` como
  token; o Nexus não aceita. Use `createToken` para obter identidade tipada.
- **Tokens declarados no arquivo de implementação.** Um consumidor que
  injeta `LOGGER` não deveria precisar importar a implementação apenas para
  obter o token. Coloque os tokens em um arquivo separado (ou em um
  barrel `*.tokens.ts`) que a implementação também importe.
- **Recriar tokens nos pontos de consumo.** Embora `createToken` concilie
  nomes simples por meio de seu registro global, derivar novamente um token
  em cada ponto de chamada é frágil (um erro de digitação, ou qualquer
  argumento de metadados, quebra a identidade). Sempre importe a mesma
  instância de token.
