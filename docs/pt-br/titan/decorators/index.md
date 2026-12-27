---
sidebar_position: 1
id: "pt-br/titan/decorators/index"
slug: "/pt-br/docs/titan/decorators"
title: "Decoradores"
description: "Todos os decoradores incluídos no Titan — o que cada um faz, quando usar e o que importar."
locale: "pt-br"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Decoradores {#decorators}

Os decoradores do Titan vêm de dois locais:

| Caminho de importação                  | Superfície                                                  |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Conjunto principal: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Conjunto completo: todos os itens acima mais `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Para o código do dia a dia, importe o conjunto principal a partir da entrada principal. Recorra ao subcaminho `/decorators` quando precisar dos extras.

## Nível de classe {#class-level}

### `@Module(options)` {#moduleoptions}

Marca uma classe como um módulo. Sem ele, a classe fica invisível para o registro de módulos.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Definindo módulos](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Marca uma classe como resolvível por DI. O contêiner pode construí-la; os parâmetros do seu construtor são resolvidos como dependências.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` implica `@Injectable()`. Use `@Injectable()` para auxiliares que não são serviços (repositórios, mapeadores, utilitários internos).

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

O identificador qualificado é `name@version`. O nome deve corresponder a `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — apenas letras latinas, números e pontos (pontos para namespacing). A versão deve ser um semver válido, caso seja fornecida.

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

`Singleton` e `Transient` também são reexportados a partir da entrada principal; `Scoped` e `Request` ficam em `/decorators`.

→ [Escopos](../di/scopes.md)

### `@Global()` {#global}

Marca um módulo como global — suas exportações ficam visíveis para todos os módulos da aplicação sem importações explícitas.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Use com moderação. Reservado para a infraestrutura do framework.

## Nível de método — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Expõe um método (ou propriedade) pelo Netron. O objeto de opções pode conter configurações de `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports` e `readonly`. Métodos sem `@Public` são visíveis no processo, mas não podem ser chamados via RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` é **opt-in**. O padrão é interno — métodos que funcionam bem dentro do processo não devem se tornar chamáveis via RPC silenciosamente sem uma decisão explícita.

A lista `transports` de um membro restringe a lista do próprio serviço; ela não pode ampliá-la. Quando omitida, significa sem restrições, e `[]` nega todos os transportes remotos. A mesma regra se aplica a métodos e propriedades, transportes HTTP e persistentes. Consulte [limites de transporte](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` e um `@Auth(...)` separado podem ser combinados em qualquer ordem de decoradores; as opções de transporte nunca anulam os requisitos de autorização.

### `@Auth(config)` {#authconfig}

Configura a autenticação e a autorização para um método. Use em conjunto com `@Public()` para uma separação de responsabilidades mais limpa. O formato de `AuthConfig`:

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

O framework de políticas (consulte `BuiltInPolicies` em `@omnitron-dev/titan/netron/auth`) fornece políticas reutilizáveis como `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` e similares.

→ [Autenticação Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Configura a limitação de taxa (rate limiting). O formato básico:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Formato avançado (baseado em níveis):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

O `RateLimitConfig` propriamente dito fica em `@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Este decorador REGISTRA o limite: ele grava metadados que a camada de autorização do Netron lê. Um segundo decorador com o mesmo nome, exportado de `@omnitron-dev/titan-ratelimit`, ENVOLVE o método e aplica o limite por conta própria. Eles se diferenciam pelo caminho de importação e pelas suas opções — `window` aqui, `windowMs` lá —, portanto, uma pilha que os mistura compila, mas faz algo diferente do que parece indicar na leitura.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Armazena o resultado do método em cache. O formato:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` e `@Contract(contract)` {#validateschema-options-and-contractcontract}

Valida a entrada (e, opcionalmente, a saída) em relação a esquemas Zod.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` é um decorador de **método**. Ele recebe um objeto de opções `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) de esquemas Zod — não um esquema isolado, e não é um decorador de parâmetro.

Outros decoradores de validação: `ValidateInput`, `ValidateOutput`, `NoValidation`, `Contracts` (nível de classe), `contract` (construtor).

→ [Validação](../validation/overview.md)

## Nível de método — utilitários {#method-level--utilities}

### `@Memoize()` {#memoize}

Memoização por instância dos resultados de métodos, indexada pelo `JSON.stringify` dos argumentos. Apenas em memória; dura enquanto a instância existir.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Tenta executar o método novamente em caso de falha com um atraso **fixo** entre as tentativas. `attempts` tem padrão 3, e `delay` tem padrão 1000 ms.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Para backoff exponencial e decisões orientadas por classificadores, use o auxiliar `computeBackoff` em `@omnitron-dev/titan/utils` com seu próprio loop de retentativa. Consulte [Resiliência / Retentativa](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Marca o método como obsoleto. Apenas metadados; o framework não registra avisos no log.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Interceptadores utilitários adicionais em `@omnitron-dev/titan/decorators/utility.ts`. Menos usados; consulte o código-fonte para ver as assinaturas atuais.

## Nível de parâmetro {#parameter-level}

### `@Inject(token)` {#injecttoken}

Especifica o token de DI para este parâmetro. Obrigatório para tokens de símbolo e multi-tokens; opcional para tokens de classe (detectado automaticamente a partir dos metadados do construtor).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Torna a dependência opcional. Se nenhum provedor estiver registrado, o parâmetro recebe `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Injetam todos os provedores registrados para um multi-token.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Injetam a partir de fontes de configuração. `@Value` resolve por meio de uma árvore de configuração; `@InjectEnv` lê `process.env`; `@InjectConfig` lê por meio de `ConfigService` (consulte [Configuração](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Injeta um token resolvido de forma preguiçosa (lazy) no primeiro uso. Usado para quebrar dependências circulares.

→ [Dependências circulares](../di/circular-dependencies.md)

## Decoradores de ciclo de vida {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Marcam métodos executados durante as fases de ciclo de vida `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Equivalente a implementar as interfaces `OnInit` / `OnDestroy`. Consulte [Decoradores de ciclo de vida](./lifecycle.md).

## Ordem dos decoradores {#decorator-order}

Ao empilhar decoradores, a ordem de declaração vai **de fora para dentro**; a execução em tempo de chamada ocorre **de dentro para fora**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Consulte [Traços de método](./method-traits.md) para orientações sobre empilhamento.

## Antipadrões {#anti-patterns}

- **Decorar métodos privados com `@Public`.** Métodos privados não foram feitos para serem chamados externamente; torná-los chamáveis via RPC representa um risco de segurança.
- **Configuração inline vs. decoradores.** `@Public({ auth: …, rateLimit: …, cache: … })` é equivalente a empilhar `@Public() @Auth(…) @RateLimit(…) @Cache(…)`. Escolha um estilo por projeto e siga-o consistentemente.
- **Usar `@Memoize` para cache entre instâncias.** A memoização é por instância. Para cache compartilhado entre chamadas e clientes, use `@Cache`.
- **Decorar construtores.** Decoradores em construtores não fazem nada no Titan — o framework lê decoradores em nível de classe, não em nível de construtor. Mova os metadados para a classe.
