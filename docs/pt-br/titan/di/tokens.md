---
sidebar_position: 4
id: "pt-br/titan/di/tokens"
slug: "/pt-br/docs/titan/di/tokens"
title: "Tokens de injeção"
description: "De classe, símbolo, múltiplo, lazy, assíncrono, opcional, de configuração e de stream — a família de tokens."
locale: "pt-br"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Tokens {#tokens}

Um token é a chave que o contêiner usa para localizar um provedor. O Nexus oferece uma família completa de construtores de token para diferentes casos de uso.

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

A propriedade fantasma `type?: T` carrega o tipo do valor para verificação em tempo de compilação; em tempo de execução, os tokens são correspondidos por igualdade de referência (identidade = símbolo `id`).

## Tipos de token {#token-kinds}

### Token de classe — a própria classe {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Quando você tem uma classe concreta, a própria classe **é** o token. Essa é a forma idiomática para classes de serviço.

### Token de símbolo — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

O nome funciona tanto como rótulo de depuração **quanto** como chave de registro: `createToken` armazena em cache por nome em um registro global do processo, portanto duas chamadas `createToken('Logger')` (sem metadados) retornam a **mesma** instância de token. Os tokens continuam sendo correspondidos pela identidade do `symbol` em tempo de execução — o registro apenas garante que essa identidade seja compartilhada para um determinado nome.

Use para: interfaces, pacotes de configuração, tipos de terceiros.

### Token múltiplo — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Use `resolveAll(token)` (ou `@InjectAll(token)` de `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` retorna apenas o primeiro provedor. Use para: registro de plugins, cadeias de middleware, validadores.
Consulte [Injeção múltipla](./multi-injection.md).

### Token opcional — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` distingue esses tokens em tempo de execução.

### Token lazy — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Marca o token como lazy (`isLazy: true`); combine-o com `container.resolveLazy(AUTH)` para adiar a construção até o primeiro uso. Útil para quebrar grafos de importação circulares. Consulte [Dependências circulares](./circular-dependencies.md).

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

Um token tipado específico para pacotes de configuração, carregando metadados opcionais `validate` e `defaults` para consumidores que leem definições de tokens de configuração.

### Token de stream — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Um token para valores em streaming (iteráveis assíncronos). Usado em padrões avançados nos quais o provedor produz dados continuamente.

### Token com escopo — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Anexa um campo de metadados `scope` ao token para documentação e inspeção (`RegistrationService` não impõe `token.scope` automaticamente — defina `scope` na definição do provedor, em `@Injectable({ scope })` ou nas opções de registro para impor um escopo de ciclo de vida).

## Helper de classe → token {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Útil quando você precisa passar o token adiante (logs, mensagens de erro) sem precisar derivá-lo novamente da classe.

## Injetando tokens {#injecting-tokens}

Em uma classe, use `@Inject(TOKEN)` para tokens que não são de classe:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Tokens de classe não precisam de `@Inject` — o Titan usa os metadados do construtor emitidos pelo TypeScript. Tokens baseados em símbolos sempre precisam de `@Inject`, pois o TypeScript não consegue emiti-los.

## Unicidade de tokens {#token-uniqueness}

Os tokens são correspondidos pela identidade do `symbol` em tempo de execução, e `createToken` sustenta essa identidade com um registro global do processo indexado por nome: duas chamadas `createToken('Logger')` (sem metadados) retornam o **mesmo** token. Passar metadados ignora o cache e gera um novo token não armazenado em cache.

Para maior clareza, declare um token compartilhado uma única vez em um módulo compartilhado e importe-o em todos os lugares, em vez de depender do registro por nome para conciliar tokens criados de forma independente.

## Convenções de nomenclatura de tokens {#token-naming-conventions}

| Convenção           | Exemplo                                 |
| ------------------- | --------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`          |
| Nome descritivo     | `'Logger'`, `'DatabasePool'`            |
| Sufixo `_TOKEN`     | `LOGGER_TOKEN` (módulos do ecossistema) |
| Sufixo `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`       |

Módulos do ecossistema (`titan-cache`, `titan-redis`, etc.) usam o sufixo `_TOKEN` de forma consistente para seus tokens exportados.

## Antipadrões {#anti-patterns}

- **Tokens de string ou symbol puros.** Embora `ServiceIdentifier<T>` aceite tokens `string` e `symbol` brutos em tempo de compilação e execução, strings puras não carregam nenhum tipo de valor fantasma e favorecem colisões silenciosas por erros de digitação. Prefira `createToken<T>(name)` para obter identidade tipada.
- **Tokens declarados no arquivo de implementação.** Um consumidor que injeta `LOGGER` não deveria precisar importar a implementação apenas para obter o token. Coloque os tokens em um arquivo separado (ou em um barrel `*.tokens.ts`) que a própria implementação também importe.
- **Recriar tokens nos pontos de consumo.** Embora `createToken` concilie nomes simples por meio de seu registro global, derivar novamente um token em cada ponto de chamada é frágil (um erro de digitação ou qualquer argumento de metadados quebra a identidade). Importe sempre a mesma instância de token.
