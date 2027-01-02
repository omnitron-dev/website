---
sidebar_position: 6
id: "pt-br/titan/recipes/multi-tenant-saas"
slug: "/pt-br/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multi-tenant"
description: "Banco de dados isolado por tenant (RLS), injeção contextual por tenant e limites de taxa no escopo do tenant."
locale: "pt-br"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# SaaS multi-tenant {#multi-tenant-saas}

Um backend SaaS onde um único processo atende a vários tenants e **não
deve** vazar dados entre eles. Três primitivas fundamentais tornam
isso seguro e ergonômico:

1. **Row-level security no banco de dados.** Cada consulta é
   automaticamente restringida ao tenant atual.
2. **Injeção contextual no contêiner de DI.** O mesmo token de
   serviço pode resolver diferentes provedores por tenant
   sem que o seu código saiba.
3. **Limites de taxa no escopo do tenant.** Planos free / pro / enterprise
   por tenant, e não por processo.

Esta receita estende a [pilha de serviço de API](./api-service.md) —
leia aquela primeiro; as diferenças aqui são os padrões de
isolamento de tenant aplicados em camadas sobre ela.

## Formato {#shape}

- **Identidade → tenant.** O JWT carrega `tenantId`; o middleware
  de autenticação o define no contexto da requisição.
- **RLS em cada consulta.** `@Policy`, `@Filter`, `@Allow` e `@Deny`
  nos repositórios restringem os resultados por `tenantId`.
- **Resolução por tenant.** Um token `STORAGE` resolve para o S3
  para tenants enterprise e para o disco local no plano gratuito — o mesmo
  código, backends diferentes.
- **Limites por plano.** O limite de taxa de cada tenant reflete o seu plano.
- **Chaves de cache por tenant.** As chaves de cache incluem o prefixo
  do tenant para que leituras nunca cruzem entre tenants.

## Arquitetura {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Definindo o contexto do tenant {#setting-the-tenant-context}

Etapa personalizada do middleware de autenticação que, após a verificação do JWT,
grava o `tenantId` no contexto da requisição:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Conecte como um middleware do Netron (ou no seu adaptador de transporte), para que
seja executado antes de cada método `@Service`.

## DI por tenant — provedores contextuais {#per-tenant-di--contextual-providers}

A intenção: um único token `STORAGE` resolve para o S3 para tenants
enterprise e para o disco local no plano gratuito — o mesmo código de serviço,
backend diferente, sem instruções `if` vazando para a lógica de negócios.

Registre `STORAGE` no Nexus como um **provedor factory `Scope.Request`**
que lê `USER_TIER` do contexto com escopo ativo (`Scope.Singleton`
armazenaria em cache o backend do primeiro tenant para todos):

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` vs provedores de `Container` do Nexus:**
> `createContextAwareProvider` (de `@omnitron-dev/titan/nexus`) constrói um
> objeto `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`)
> para `ContextManager.selectProvider(...)` e classes `ResolutionStrategy`
> (`TenantStrategy`, etc.), em vez de ser passado diretamente como uma definição
> de provedor de `Container`. Ao usar `createContextAwareProvider` com
> `ContextManager.createResolutionContext()`, leia `USER_TIER` via
> `getContextManager().getCurrentContext().get(USER_TIER)` (não uma chave
> `'tenant'` sem tipo) a partir do contexto ativo. Consulte
> [DI / Injeção Contextual](../di/contextual-injection.md) para ver o modelo
> completo de provedores contextuais, o uso de `@InjectContext` e como implementar
> uma `ResolutionStrategy` personalizada.

## RLS em cada repositório {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

O contexto de RLS é estabelecido com `rlsContext.runAsync(...)` (de
`@kysera/rls`) em torno da consulta — conecte-o a partir do seu middleware de autenticação para que
cada requisição seja executada dentro do contexto do seu tenant:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Cada consulta regular por meio de `OrdersRepository` passa então a ser restringida ao
tenant no contexto de RLS ativo. `@BypassRLS` é a válvula de escape
explícita para operações entre tenants — cada uso deve ser
auditado.

> A imposição de RLS exige que o `rlsPlugin` do Kysera esteja ativo na
> conexão (adicione-o em `kysera.plugins`). Os decoradores `@Policy`/`@Filter`/
> `@Allow`/`@Deny` declaram as regras; o plugin as aplica.

## Chaves de cache no escopo do tenant {#tenant-scoped-cache-keys}

Os callbacks `keyGenerator`/`tags` de `@Cacheable` recebem os **argumentos
do método** (`(...args)`), e não um contexto ambiente. Portanto, o `tenantId`
com o qual a chave é prefixada precisa estar acessível a partir dos argumentos — o contrato
mais simples é passá-lo explicitamente:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

As chaves de cache são prefixadas com `tenantId`; um acerto de cache para o tenant A
**não pode** ser retornado para o tenant B. (Se você preferir derivar o
tenant a partir do contexto da requisição em vez de um parâmetro, leia-o do
`ContextManager` do nexus dentro do corpo do método e construa a chave
com `keyPrefix` + um handle de cache por chamada em vez de `keyGenerator`.)

## Limites de taxa por plano de tenant {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

No seu serviço. `@RateLimit` recebe apenas um objeto de opções; `keyGenerator`
recebe os argumentos do método (não um contexto), e `tier` é uma string
com o nome do plano. Passe o tenant (e o seu plano resolvido) como argumentos:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` verifica `this.__rateLimitService__` primeiro e recorre ao
> `RateLimitService` ambiente publicado por `TitanRateLimitModule` (injetar
> `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`
> torna a dependência explícita e é obrigatório ao executar fora de
> `TitanRateLimitModule`).

## Notas de conexão entre módulos {#cross-module-wiring-notes}

| Preocupação                      | Detalhe de conexão                                                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagação de contexto           | Dois contextos distintos: o `ContextManager` do nexus (definido no middleware) alimenta `ResolutionStrategy` + DI por tenant; o contexto de autenticação de `@kysera/rls` (definido via `rlsContext.runAsync`) alimenta as regras `@Filter`/`@Allow` de RLS. Chaves de cache/limite de taxa vêm dos argumentos do método |
| Bypass de RLS                    | `@BypassRLS` é estrutural — cada caso de uso precisa de uma justificativa por escrito; combine com um log de auditoria |
| Prefixo da chave de cache        | Sempre incorpore o tenant no `keyGenerator` (a partir de um argumento do método) — nunca use um id bruto como chave |
| Banco de dados por tenant (avançado) | Para isolamento físico, registre múltiplas conexões nomeadas (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + um provedor contextual escolhe a correta |
| Chave de limite de taxa          | Uma chave no escopo do tenant evita que um tenant esgote a cota de outro                             |
| Claims do JWT                    | `tenantId` e `tier` devem ser claims assinadas no JWT — elas não podem ser fornecidas pelo cliente   |
| Pureza da estratégia             | `applies`/`select` de uma `ResolutionStrategy` (e `provide` de um provedor) devem ser funções puras do contexto — efeitos colaterais as tornam intestáveis e dependentes de ordem |

## Lista de verificação para produção {#production-checklist}

- [ ] **O JWT carrega `tenantId` e `tier` como claims assinadas** (não fornecidas por cabeçalho)
- [ ] **Cada repositório possui `@Filter` para escopo do tenant** OU `@BypassRLS` justificado
- [ ] **Cada chave de cache inclui o prefixo do tenant** — sem exceções
- [ ] **Chaves de limite de taxa incluem o prefixo do tenant** — o mesmo
- [ ] **`STORAGE` (ou outros provedores condicionais ao tenant) resolvido por requisição** (escopo por requisição) — um `Singleton` armazenaria em cache a instância do primeiro tenant para todos
- [ ] **Consultas entre tenants (fluxos administrativos) auditadas** — toda chamada `@BypassRLS` registrada em log
- [ ] **Chaves de contexto `TENANT_ID` e `USER_TIER` definidas em um único lugar** e importadas em todo o código — erros de digitação nas chaves quebram o isolamento silenciosamente
- [ ] **Testes de integração cobrem tentativas entre tenants** — garanta que tentativas de vazamento recebam resultados vazios, e não acesso

## Antipadrões específicos de multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Fazer cache sem prefixo de tenant.** Acerto de cache para o tenant A retornado
  para o tenant B. Fácil de passar despercebido na revisão de código; capture com uma regra
  de lint que exija `keyGenerator` em `@Cacheable`.
- **Provedores contextuais `Singleton`.** A instância do primeiro tenant fica
  em cache para sempre. Use sempre `Scope.Request`.
- **Conexões de banco de dados por tenant sem limites de pool.** Um pod
  com 100 tenants × pool máximo de 20 = 2.000 conexões; o Postgres
  rejeita após algumas centenas.
- **`@BypassRLS` sem trilha de auditoria.** Use um decorador de auditoria por
  método que registre toda chamada de bypass.
- **`tenantId` vindo de um cabeçalho.** Facilmente falsificável. Sempre derive de
  claims assinadas do JWT.

## Veja também {#see-also}

- [Pilha de serviço de API](./api-service.md) — a base que esta receita estende
- [DI / Injeção Contextual](../di/contextual-injection.md) — o padrão subjacente
- [RLS de `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` para chaves por tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — planos por nível
