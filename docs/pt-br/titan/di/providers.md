---
sidebar_position: 2
id: "pt-br/titan/di/providers"
slug: "/pt-br/docs/titan/di/providers"
title: "Provedores"
description: "Os tipos de provedores que o Nexus entende e os helpers que os constroem."
locale: "pt-br"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Provedores {#providers}

Um provedor informa ao contêiner *como* produzir um valor para um token.
O Nexus expõe quatro formatos principais, além de variantes assíncronas, condicionais
e múltiplas — e funções auxiliares que os produzem.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

O padrão. O contêiner chama `new` na classe, resolvendo primeiro suas
dependências de construtor.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

Um `ClassProvider` também aceita `condition` (um predicado de contexto) e
`fallback` (um provedor a ser usado quando a condição falha). `async` e
`timeout`/`retry` pertencem a `FactoryProvider`, não a `ClassProvider`.

No Titan, é nisso que `@Module({ providers: [ConsoleLogger] })`
se transforma. A forma apenas com a classe é um atalho:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Use quando: o valor for uma classe que você controla e o contêiner puder
construí-la.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Um valor pré-construído. O contêiner entrega o mesmo valor todas as vezes.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Ou por meio de um helper — observe que os helpers recebem o token e retornam uma
tupla `[token, provider]` pronta para ser espalhada em `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Use quando: o valor for um dado, um objeto externo ou uma constante.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Uma função chamada uma vez (por escopo) para produzir o valor. A factory
pode declarar suas próprias dependências via `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

A factory pode retornar uma Promise; declare com `async: true` ou use
`resolveAsync` no lado do chamador:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Use quando: o valor exigir configuração assíncrona, lógica de construção
complexa ou uma decisão em tempo de execução.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Cria um alias de um token para outro. Resolver o alias retorna o que quer que
o outro token resolva.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Use quando: você quiser que dois tokens se refiram ao mesmo objeto —
feature flags que definem qual implementação usar, wrappers de abstração,
migração gradual entre duas interfaces.

## 5. MultiProvider — `multi: true` (ou `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Vários provedores são registrados para o mesmo multi-token. Use `resolveAll`
(ou `@InjectAll` de `@omnitron-dev/titan/decorators` em um construtor) para
resolver todos eles como um array (`container.resolve(VALIDATORS)` retorna apenas
o **primeiro** provedor registrado e lança `DependencyNotFoundError` se nenhum
estiver registrado):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Consulte [Injeção múltipla](./multi-injection.md) para ver o padrão completo.

## Provedores condicionais — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

O predicado `condition` é executado em tempo de resolução contra o
`ResolutionContext`; se retornar false, o provedor `fallback` é
usado. (`condition` e `fallback` são campos de primeira classe em todos os
formatos de provedor — consulte `types.ts`.)

## Resumo das opções de provedor {#provider-options-summary}

| Opção        | Padrão               | Efeito                                                            |
| ------------ | -------------------- | ----------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Tempo de vida — consulte [Escopos](./scopes.md)                   |
| `inject`     | `[]`                 | Tokens para argumentos de `useFactory` ou parâmetros de construtor |
| `multi`      | `false`              | Injeção múltipla — vários provedores por token                    |
| `async`      | `false`              | Apenas `FactoryProvider` — o provedor produz uma Promise          |
| `condition`  | —                    | Predicado de contexto; recorre a `fallback` quando falso          |
| `fallback`   | —                    | Provedor usado quando `condition` retorna falso                   |

## Predicados de provedor {#provider-predicates}

Predicados auxiliares para introspecção:

| Função                         | O que verifica                                                             |
| ------------------------------ | -------------------------------------------------------------------------- |
| `isConstructor(value)`         | O valor é um construtor de classe?                                         |
| `isAsyncProvider(provider)`    | O provedor produz uma Promise?                                             |
| `isMultiProvider(provider)`    | Está registrado como `multi: true`?                                        |
| `hasScope(provider, scope)`    | `provider` declara o `Scope` especificado (`provider.scope === scope`)?    |

## Escolhendo entre os tipos de provedor {#choosing-between-provider-types}

| Se você tem …                                                | Use                              |
| ------------------------------------------------------------ | -------------------------------- |
| Uma classe que você pode instanciar diretamente com `new`    | `useClass`                       |
| Um objeto pré-construído, literal ou constante               | `useValue`                       |
| Uma função que produz o valor (síncrona ou assíncrona)       | `useFactory`                     |
| Um token que deve espelhar outro                             | `useToken`                       |
| Várias contribuições independentes para um consumidor        | `multi: true`                    |
| Condicional baseado em contexto / configuração               | `createConditionalProvider`      |

## Antipadrões {#anti-patterns}

- **`useFactory` para construção trivial.** Se a factory for apenas
  `() => new MyClass()`, use `useClass`.
- **`useValue` para estado compartilhado mutável.** Um provedor `useValue`
  entrega a *mesma referência* todas as vezes. Se os consumidores o modificarem,
  o estado será global. Encapsule estado mutável em uma classe.
- **Provedores assíncronos em caminhos críticos (hot paths).** A resolução assíncrona aguarda uma
  Promise em cada chamada (por escopo). Prefira inicialização assíncrona antecipada em
  hooks de ciclo de vida `onStart`.
