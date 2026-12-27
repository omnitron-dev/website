---
sidebar_position: 6
id: "pt-br/titan/di/contextual-injection"
slug: "/pt-br/docs/titan/di/contextual-injection"
title: "Injeção Contextual"
description: "Resolva diferentes provedores com base no contexto de tempo de execução — usuário atual, ambiente, feature flags, tenant."
locale: "pt-br"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "68ab158a7c82f6ab"
---

# Injeção Contextual {#contextual-injection}

A injeção contextual permite que um único token seja resolvido para
**diferentes provedores** dependendo do contexto de tempo de execução —
o usuário atual, o tenant ativo, o ambiente ou uma feature flag. Mesma
dependência, implementação diferente, escolhida por requisição ou por
escopo.

Todo o subsistema fica em
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/titan/src/nexus/context.ts).
Ele tem quatro peças principais:

- **`ContextProvider`** — um conjunto chave/valor de valores de contexto
  (`get`/`set`/`has`/…), com herança encadeada a partir do pai.
- **`ContextManager`** — mantém o `ContextProvider` ativo
  (isolado por fluxo assíncrono via `AsyncLocalStorage`) e o registro
  de estratégias de resolução.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  dado um array de provedores candidatos e um `ResolutionContext`, ele
  escolhe um.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  um provedor cujo valor é calculado a partir do contexto de resolução.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Quando você precisa disso {#when-you-need-it}

Três cenários que se reduzem a "esta dependência depende de quem está
pedindo":

1. **Multitenancy.** O tenant A usa um backend de armazenamento diferente
   do tenant B.
2. **Feature flags.** Novos usuários recebem o novo processador de
   pagamentos; usuários antigos recebem o legado.
3. **Comportamento por função (role).** Administradores veem consultas
   com auditoria; usuários comuns veem consultas simples.

Sem injeção contextual, você escreveria
`if (tenant === 'X') { useA() } else { useB() }` em cada consumidor.
A injeção contextual move essa decisão para o contêiner.

## Como a resolução propaga o contexto {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Dois fatos sobre esse fluxo valem ser destacados logo de início:

1. **Os valores de contexto ficam em um `ContextProvider`, não no
   `ContextManager`.** `ContextManager.getCurrentContext()` retorna o
   `ContextProvider` ativo, e `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` são todos métodos *desse* objeto
   (a interface `ContextProvider` em `nexus/context.ts`).
2. **A seleção de estratégia é uma chamada explícita.** Uma estratégia
   nunca é executada "automaticamente" em um simples
   `container.resolve(token)`. O código que possui vários provedores
   candidatos para um token chama
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   que percorre as estratégias registradas e retorna um provedor
   (`ContextManager.selectProvider`). O `ResolutionContext.metadata` que
   ele lê é construído por `createResolutionContext`, que achata o
   `ContextProvider` atual em um objeto simples via `toObject()`
   (`createResolutionContext`).

Os quatro blocos fundamentais:

- **`ContextProvider`** — o conjunto chave/valor por fluxo.
- **`ContextKey<T>`** — chave tipada para uma parte do contexto.
- **`ResolutionStrategy`** — mapeia `(provedores candidatos, contexto) →
  um provedor`.
- **`ContextAwareProvider`** — um provedor cujo valor é calculado a
  partir do contexto de resolução.

## Estratégias integradas {#built-in-strategies}

| Estratégia            | O que ela lê                                  |
| --------------------- | --------------------------------------------- |
| `TenantStrategy`      | ID do tenant vindo do contexto                |
| `RoleBasedStrategy`   | Função (role) do usuário atual                |
| `EnvironmentStrategy` | Ambiente orientado por NODE_ENV / configuração |
| `FeatureFlagStrategy` | Consulta de flag                              |

Elas se compõem com o `ContextManager` para conduzir a resolução.

## Definindo uma chave de contexto {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` é um registro de chaves predefinidas usadas pelo
framework (consulte o código-fonte para ver o conjunto canônico).

## Definindo o contexto por requisição {#setting-context-per-request}

O `ContextManager` mantém o registro de estratégias e o contexto ativo.
Os métodos de acesso chave/valor —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
ficam no **`ContextProvider`** retornado por `getCurrentContext()`,
portanto o middleware de requisição passa pelo gerenciador para definir
valores:

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Para vincular um contexto a um único fluxo assíncrono — para que
requisições concorrentes não vejam os valores umas das outras — envolva
o handler da requisição em `runWithContext`. O `ContextProvider` ativo é
armazenado em um quadro do `AsyncLocalStorage`, de modo que cada chamada
a `getCurrentContext()` dentro do callback (inclusive entre chamadas
`await`) vê o mesmo provedor (`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> O `Container` do Nexus mantém seu próprio `ContextManager` e um
> `ContextProvider` raiz. `container.getContext()` retorna esse provedor
> e `container.withContext(fn)` executa `fn` dentro do quadro de
> contexto do contêiner (`Container.getContext` /
> `Container.withContext`) — conveniente quando você está conectando o
> contexto fora de uma camada HTTP.

## Ponta a ponta: seleção de provedor orientada por contexto {#end-to-end-context-driven-provider-selection}

Aqui está o ciclo completo, espelhando o teste de integração em
`test/nexus/context/context.spec.ts`. Preenchemos um contexto com
escopo de requisição, executamos um handler dentro dele, construímos um
`ResolutionContext` e deixamos as estratégias escolherem o provedor
certo de um array de candidatos:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Percorrendo `ContextManager.selectProvider`:

- `selectProvider` faz retorno antecipado quando há 0 ou 1 candidato.
- Caso contrário, itera sobre as estratégias **na ordem de registro**
  (`environment`, depois `feature-flag`, depois `tenant`, depois
  `role-based` por padrão) e chama `applies(token, ctx)` em cada uma.
- A primeira estratégia cujo `applies` retornar `true` executa
  `select(providers, ctx)`; se o retorno for um provedor truthy, ele
  vence. Aqui, `EnvironmentStrategy.applies` é verdadeiro (os metadados
  contêm `environment`) e seu `select` corresponde a
  `provider.environment === 'production'`.
- Se nenhuma estratégia se aplicar (ou nenhuma selecionar um provedor),
  ele recorre a `providers[0]`.

Como `environment` é registrada primeiro, ela tem precedência sobre
`tenant` quando ambas poderiam corresponder — a ordem de registro é o
critério de desempate.

## Construindo um provedor ciente de contexto {#building-a-context-aware-provider}

`createContextAwareProvider` é um auxiliar de identidade sobre a
interface `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` em `nexus/context.ts`). Ele retorna seu
argumento sem alterações; seu único papel é fornecer o formato tipado.
O callback `provide` recebe o `ResolutionContext` ativo e retorna o
valor (ou uma Promise dele); o opcional `canProvide` permite que um
provedor opte por não participar de um contexto:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Toda a ramificação fica dentro de `provide`; leia o que precisar de
`context.metadata`, que `createResolutionContext` preencheu a partir do
`ContextProvider` atual via `toObject()` — assim, uma chave definida
como `ContextKeys.Tenant` (nome `'tenant'`) pode ser lida em
`context.metadata['tenant']`.

Esse é um mecanismo **distinto** de `ResolutionStrategy`. Um provedor
ciente de contexto calcula *um* valor a partir do contexto; estratégias
*escolhem entre vários* provedores pré-construídos. Use um provedor
ciente de contexto quando o valor for barato de calcular inline; use
estratégias (+ `selectProvider`) quando você tiver várias
implementações concretas para escolher.

## Composição com escopos {#composition-with-scopes}

Provedores contextuais normalmente vivem no escopo `Request` — o
contexto varia por requisição, então a resolução também deve variar. Um
provedor contextual `Singleton` resolveria uma vez e armazenaria o
resultado em cache, anulando o propósito.

| Escopo      | Comportamento com contexto                                                        |
| ----------- | --------------------------------------------------------------------------------- |
| `Singleton` | A estratégia roda uma vez na primeira resolução; resultado em cache para sempre   |
| `Request`   | A estratégia roda uma vez por requisição; resultado em cache durante a requisição |
| `Transient` | A estratégia roda a cada resolução                                                |

`Request` é quase sempre a resposta certa. (Isso pressupõe que você
conectou `selectProvider`/`provide` em uma factory registrada nesse
escopo — o escopo define com que frequência essa factory é reexecutada,
e a factory é onde a estratégia ou o `provide` ciente de contexto é
invocado.)

## Decorador `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` é um decorador de **parâmetro** que marca um
parâmetro de construtor (ou método) para receber um único **valor** de
contexto, identificado por sua `ContextKey` — ele não injeta o
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Por baixo dos panos, o decorador apenas registra metadados: ele grava a
chave em um mapa `context:inject` indexado pela posição do parâmetro, via
`Reflect.defineMetadata('context:inject', …)` (o decorador
`InjectContext`). O runtime integrador lê esses metadados e fornece
`getCurrentContext().get(key)` para o parâmetro marcado. (Um
`container.resolve()` simples não interpreta `context:inject` por conta
própria — ele é consumido pela camada de serviço que constrói a
instância.)

Use-o com moderação. Trazer o contexto para o código de negócio borra a
fronteira que a injeção contextual pretende traçar: idealmente, um
serviço recebe a *implementação* certa e nunca inspeciona o contexto
por conta própria.

## Estratégias personalizadas {#custom-strategies}

Implemente `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— e registre-a com `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` recebe o **array** de provedores candidatos e o
`ResolutionContext`, e retorna o provedor escolhido. `applies` controla
se a estratégia sequer é executada para um determinado token/contexto.

`registerStrategy` indexa as estratégias por `name`, portanto registrar
uma estratégia cujo nome corresponda ao de uma já integrada a substitui;
use um nome novo para adicioná-la junto às padrão, ou
`unregisterStrategy('environment')` para descartar uma das estratégias
integradas. Estratégias recém-registradas são anexadas ao final, então
são consultadas *depois* das quatro padrão — a ordem importa porque a
primeira estratégia que tanto atender a `applies` quanto retornar um
provedor vence (registro de estratégias e `selectProvider`).

## Antipadrões {#anti-patterns}

- **Contextual para decisões estáticas.** Se a escolha de "qual
  armazenamento usar" é decidida na inicialização, use um provedor comum
  (ou `EnvironmentStrategy` no momento do registro). O mecanismo
  contextual adiciona custo em tempo de execução.
- **Ler o contexto manualmente dentro de serviços.** O objetivo da
  injeção contextual é empurrar a decisão para uma estratégia ou um
  provedor ciente de contexto, não para a lógica de negócio.
- **Esquecer de definir o contexto.** Uma estratégia que lê `tenant` de
  um contexto que nunca foi definido não tem nada com que corresponder,
  então `selectProvider` recorre a `providers[0]`. Certifique-se de que
  o middleware que define o contexto execute (dentro de
  `runWithContext`) antes de a seleção acontecer.
- **Estratégia com efeitos colaterais.** As estratégias são consultadas
  durante a resolução; elas devem ser funções puras do contexto.
