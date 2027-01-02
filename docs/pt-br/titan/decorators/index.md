---
sidebar_position: 1
id: "pt-br/titan/decorators/index"
slug: "/pt-br/docs/titan/decorators"
title: "Decoradores"
description: "Todos os decoradores fornecidos pelo Titan — o que cada um faz, quando usar e o que importar."
locale: "pt-br"
canonicalId: "titan/decorators/index"
canonicalSha256: "299358f01b185fce"
---

# Decoradores {#decorators}

Os decoradores do Titan vêm de dois locais:

| Caminho de importação                  | Superfície                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Conjunto principal: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Conjunto completo: todos os itens acima mais `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` e auxiliares de decoradores personalizados (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — note que `CustomDecoratorConfig.hooks.onResolve` não está implementado em tempo de execução na `v0.4.51`) |

Para o código do dia a dia, importe o conjunto principal da entrada principal. Recorra
ao subcaminho `/decorators` quando precisar dos recursos extras.

## Nível de classe {#class-level}

### `@Module(options)` {#moduleoptions}

Marca uma classe como um módulo. Sem ele, a classe fica invisível para o
registro de módulos.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Definindo Módulos](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Marca uma classe como passível de resolução por DI. O contêiner pode construí-la; seus
parâmetros do construtor são resolvidos como dependências.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Use `@Injectable()` para
auxiliares que não são serviços (repositórios, mapeadores, utilitários internos).

→ [Provedores](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Marca uma classe como um serviço RPC do Netron.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

O identificador qualificado é `name@version`. O nome deve corresponder a
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — apenas letras latinas, números e
pontos (pontos para namespaces). A versão deve ser um semver válido,
caso fornecida.

`@Service` implica `@Injectable()`.

→ [Serviços Netron](../netron/services.md)

### Atalhos de escopo {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` e `Transient` também são reexportados da entrada principal;
`Scoped` e `Request` ficam em `/decorators`.

→ [Escopos](../di/scopes.md)

### `@Global()` {#global}

Marca um módulo como global — suas exportações ficam visíveis para todos os módulos
da aplicação sem importações explícitas.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Use com moderação. Reservado para infraestrutura de framework.

## Nível de método — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expõe um método (ou propriedade) via Netron. O objeto de opções pode
conter `auth`, `transports`, `readonly`, `holds` e espaços apenas de metadados
(`rateLimit`, `cache`, `audit`, `prefetch`). Métodos sem `@Public` são
visíveis para o processo, mas não podem ser chamados via RPC.

> **Campos aplicados vs. apenas metadados:** Em tempo de execução, o Netron aplica `auth`,
> `transports`, `readonly` e `holds` (`holds: true` exclui a duração de espera de long-poll
> das janelas de latência HTTP). Os campos `rateLimit`, `cache`, `audit` e
> `prefetch` apenas gravam metadados Reflect — Titan/Netron **não**
> aplica limitação de taxa, cache de resposta, auditoria ou pré-carregamento automaticamente a partir desses
> campos. Use `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` ou middleware do Netron quando precisar de aplicação em tempo de execução.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` é **opt-in**. O padrão é interno — métodos que
parecem seguros dentro do processo não devem se tornar silenciosamente chamáveis via RPC
sem uma decisão explícita.

A lista `transports` de um membro restringe a lista do próprio serviço; ela não pode
ampliá-la. Quando omitida, significa sem restrições, e `[]` nega todos os transportes remotos. A mesma
regra cobre métodos e propriedades, transportes HTTP e persistentes. Veja
[limites de transporte](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` e um `@Auth(...)` separado compõem em qualquer
ordem de decoradores; as opções de transporte nunca apagam os requisitos de autorização.

### `@Auth(config)` {#authconfig}

Configura autenticação e autorização para um método. Use
em conjunto com `@Public()` para uma separação de responsabilidades mais limpa. O formato
de `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

O framework de políticas (veja `BuiltInPolicies` em
`@omnitron-dev/titan/netron/auth`) fornece políticas reutilizáveis como
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` e similares.

→ [Autenticação Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Grava metadados Reflect de limite de taxa (`method:rateLimit`) em um método usando
`RateLimitConfig` de `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` não possui propriedade `limit` de nível superior — os limites são configurados via
`defaultTier` e `tiers` (cada `RateLimitTier` exige `name: string`).

> **Apenas metadados:** `@RateLimit` de `@omnitron-dev/titan/decorators` apenas
> anexa metadados Reflect; o Netron **não** os aplica automaticamente durante o
> despacho. Para aplicar limites de taxa em tempo de execução, use `TransportRequestLimiter` no
> transporte, middleware de limite de taxa HTTP do Netron ou o decorador envolvente `@RateLimit`
> exportado de `@omnitron-dev/titan-ratelimit` (que recebe `windowMs`
> em vez de `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Grava metadados Reflect de cache (`method:cache`) em um método:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Apenas metadados:** `@Cache` de `@omnitron-dev/titan/decorators` **não**
> envolve nem armazena em cache a chamada do método em si — ele apenas armazena metadados para
> interceptadores personalizados ou ferramentas. Para cache real, injete `CacheService` de
> `@omnitron-dev/titan-cache` ou use `@Memoize()` para memoização em memória por
> instância.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` e `@Contract(contract)` {#validateschema-options-and-contractcontract}

Anexam esquemas Zod a uma classe de serviço (`@Contract`) ou a métodos individuais
(`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Despacho RPC automático vs. `ValidationMiddleware`:** Na `v0.4.51`, o despacho RPC do Netron
> aplica **apenas** esquemas `input` de `@Contract(...)` em nível de classe
> (lançando `TitanError` `400 INVALID_ARGUMENT`). Posicione `@Contract` **acima** de
> `@Service` (ou passe `contract` dentro de `@Service({ name, version, contract })`)
> para que os transportes WebSocket / TCP / Unix recebam os metadados do contrato. Decoradores
> de método (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) e verificações de `output`/`stream` só executam quando envolvidos
> via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) de `@omnitron-dev/titan/validation`.

`@Validate` é um decorador de **método** que recebe um objeto `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) — não um esquema isolado nem
um decorador de parâmetro. Outras exportações de validação de
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder` e `Contracts` (namespace de modelos como
`Contracts.crud(...)`).

→ [Validação](../validation/overview.md)

## Nível de método — utilitários {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoização por instância dos resultados do método, indexada por `JSON.stringify`
dos argumentos. Apenas em memória; vive enquanto a instância existir.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Tenta novamente o método em caso de falha com um atraso **fixo** entre as
tentativas. `attempts` tem padrão 3 e `delay` tem padrão 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Para backoff exponencial e filtragem por predicado diretamente como decorador, use
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` de
`@omnitron-dev/titan/decorators`, ou combine `computeBackoff` de
`@omnitron-dev/titan/utils` com seu próprio loop de tentativas. Veja
[Resiliência / Tentativas](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marca o método como obsoleto e **registra um aviso em cada chamada** (via
`logger` / `_logger` / `log` da instância, ou um aviso de console alternativo).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptadores utilitários de método adicionais (mais `TimeoutError`) exportados de
`@omnitron-dev/titan/decorators`. Diferentemente dos decoradores RPC apenas de metadados, estes
envolvem `descriptor.value` em tempo de execução.

## Nível de parâmetro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Especifica o token de DI para este parâmetro. Obrigatório para tokens de símbolo
e multi-tokens; opcional para tokens de classe (detectado automaticamente
a partir dos metadados do construtor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Torna a dependência opcional. Se nenhum provedor estiver registrado, o
parâmetro recebe `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injetam todos os provedores registrados para um multi-token.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Injeta `token` condicionalmente quando o predicado sem argumentos
`condition(): boolean` retorna `true`; caso contrário, recorre a `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injetam a partir de fontes de configuração. `@Value` resolve por meio de uma
árvore de configuração; `@InjectEnv` lê `process.env`; `@InjectConfig` lê
por meio de `ConfigService` (veja [Configuração](../configuration/overview.md)).

## Nível de propriedade {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Decorador de propriedade** (não um decorador de parâmetro de construtor) que define um
getter preguiçoso na propriedade da classe e resolve a dependência no primeiro acesso.
Usado para quebrar dependências circulares.

→ [Dependências Circulares](../di/circular-dependencies.md)

## Decoradores de ciclo de vida {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marcam métodos que são executados durante as fases de ciclo de vida `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivalente a implementar as interfaces `OnInit` / `OnDestroy`. Veja
[Decoradores de Ciclo de Vida](./lifecycle.md).

## Ordem dos decoradores {#decorator-order}

Distinga **decoradores de metadados** de **interceptadores envolventes**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` e `@Validate` apenas chamam
  `Reflect.defineMetadata(...)`. Empilhar decoradores de metadados de método em qualquer
  ordem produz exatamente os mesmos metadados; a ordem de execução no momento da chamada é
  determinada pelo pipeline de requisições do Netron, não pela ordem de declaração. (Para
  validação em nível de classe, posicione `@Contract(...)` **acima** de `@Service(...)` — ou
  passe `contract` em `@Service({ name, version, contract })` — porque decoradores de classe
  são avaliados de baixo para cima e `@Contract` faz merge nos metadados
  `'netron:service'` existentes.)
- Interceptadores envolventes construídos com `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`) envolvem
  `descriptor.value`, portanto o wrapper mais externo executa primeiro na entrada e por último no
  retorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Veja [Características de Métodos](./method-traits.md) para orientações sobre empilhamento.

## Antipadrões {#anti-patterns}

- **Decorar métodos privados com `@Public`.** Métodos privados
  não devem ser chamados de fora; torná-los chamáveis via RPC
  é um risco de segurança.
- **Esperar que `@RateLimit` ou `@Cache` de `@omnitron-dev/titan/decorators`
  apliquem limites ou cache em tempo de execução.** Eles gravam apenas metadados Reflect; use
  `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` e
  `@omnitron-dev/titan-cache` para aplicação em tempo de execução.
- **Usar `@Memoize` para cache entre instâncias.** A memoização é
  por instância. Para cache compartilhado entre chamadas e instâncias, injete
  `CacheService` de `@omnitron-dev/titan-cache`.
- **Decorar construtores.** Decoradores em construtores não fazem
  nada no Titan — o framework lê decoradores em nível de classe,
  não em nível de construtor. Mova os metadados para a classe.
