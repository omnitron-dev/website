---
sidebar_position: 6
id: "pt-br/titan/recipes/multi-tenant-saas"
slug: "/pt-br/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multi-tenant"
description: "Banco de dados isolado por tenant (RLS), injeção contextual por tenant e limites de taxa no escopo do tenant."
locale: "pt-br"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# SaaS multi-tenant {#multi-tenant-saas}

Um backend SaaS em que um único processo atende a vários tenants e **não
deve** vazar dados entre eles. Três primitivas estruturais tornam isso
seguro e ergonômico:

1. **Row-level security no banco de dados.** Toda consulta é
   restringida automaticamente ao tenant atual.
2. **Injeção contextual no contêiner de DI.** O mesmo token de
   serviço pode resolver diferentes provedores por tenant sem que o seu
   código precise saber disso.
3. **Limites de taxa no escopo do tenant.** Planos free / pro /
   enterprise por tenant, e não por processo.

Esta receita estende a [stack de serviço de API](./api-service.md) —
leia aquela primeiro; as diferenças aqui são os padrões de isolamento
de tenant aplicados em camadas por cima.

## Formato {#shape}

- **Identidade → tenant.** O JWT carrega `tenantId`; o middleware de
  autenticação o define no contexto da requisição.
- **RLS em toda consulta.** `@Policy`, `@Filter`, `@Allow` e `@Deny`
  nos repositórios restringem os resultados por `tenantId`.
- **Resolução por tenant.** Um token `STORAGE` resolve para o S3 para
  tenants enterprise e para o disco local no plano gratuito — o mesmo
  código, backends diferentes.
- **Limites por plano.** O limite de taxa de cada tenant reflete o seu
  plano.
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

Etapa personalizada do middleware de autenticação que, após a
verificação do JWT, grava o `tenantId` no contexto da requisição:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Conecte como um middleware do Netron (ou no seu adaptador de
transporte), para que seja executado antes de cada método `@Service`.

## DI por tenant — provedores contextuais {#per-tenant-di--contextual-providers}

A intenção: um único token `STORAGE` resolve para S3 para tenants
enterprise e para disco local no plano gratuito — o mesmo código de
serviço, backends diferentes, sem instruções `if` vazando para a lógica
de negócios.

`createContextAwareProvider` é um helper de identidade sobre a interface
`ContextAwareProvider` — um único objeto com um método
`provide(context)` e uma guarda opcional `canProvide(context)`
(`createContextAwareProvider` em `packages/titan/src/nexus/context.ts`).
**Não** existe array `strategies` e **não** existe chave `factory`; a
ramificação fica dentro de `provide`, e o tenant é lido a partir de
`metadata` no contexto de resolução:

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

O tenant vai parar em `context.metadata` porque
`ContextManager.createResolutionContext` incorpora o `ContextProvider`
ativo em `metadata` (portanto, o `TENANT_ID` que o seu middleware
definiu, além do `ContextKeys.Tenant` integrado, ficam visíveis lá). As
classes `ResolutionStrategy` integradas (`TenantStrategy`, etc.) são um
mecanismo **separado** — `ContextManager.selectProvider()` as utiliza
para escolher entre *vários* provedores registrados; elas não são
passadas para `createContextAwareProvider`.

Resolva `storageProvider` em **`Scope.Request`** para que o callback
`provide` seja executado novamente a cada requisição (um `Singleton`
colocaria em cache o backend do primeiro tenant para todo mundo). Veja
[DI / Injeção Contextual](../di/contextual-injection.md) para o modelo
completo de provedores contextuais, o uso de `@InjectContext` e a
criação de uma `ResolutionStrategy` personalizada.

## RLS em todo repositório {#rls-on-every-repository}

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
`@kysera/rls`) ao redor da consulta — conecte-o a partir do seu
middleware de autenticação para que toda requisição seja executada
dentro do contexto do seu tenant:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Toda consulta regular por meio de `OrdersRepository` passa então a ser
restringida ao tenant no contexto de RLS ativo. `@BypassRLS` é a válvula
de escape explícita para operações entre tenants — cada uso deve ser
auditado.

> A aplicação de RLS exige que o `rlsPlugin` do Kysera esteja ativo na
> conexão (adicione-o em `kysera.plugins`). Os decoradores `@Policy` /
> `@Filter` / `@Allow` / `@Deny` declaram as regras; o plugin as aplica.

## Chaves de cache no escopo do tenant {#tenant-scoped-cache-keys}

Os callbacks `keyGenerator` / `tags` de `@Cacheable` recebem os
**argumentos do método** (`(...args)`), não um contexto ambiente.
Portanto, o `tenantId` que prefixa a chave precisa ser acessível a
partir dos argumentos — o contrato mais simples é passá-lo
explicitamente:

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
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

As chaves de cache são prefixadas com `tenantId`; um acerto de cache do
tenant A **não pode** ser retornado para o tenant B. (Se você preferir
derivar o tenant do contexto da requisição em vez de um parâmetro, leia-o
do `ContextManager` do nexus dentro do corpo do método e monte a chave
com `keyPrefix` + um handle de cache por chamada em vez de
`keyGenerator`.)

## Limites de taxa por plano do tenant {#tenant-tier-rate-limits}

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

No seu serviço, `@RateLimit` recebe apenas um objeto de opções;
`keyGenerator` recebe os argumentos do método (não um contexto) e `tier`
é uma string com o nome do plano. Passe o tenant (e o plano resolvido)
como argumentos:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> O decorador também precisa do limitador injetado como
> `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — veja a
> stack de serviço de API — ou ele permitirá silenciosamente todas as
> requisições.

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Preocupação                      | Detalhe de integração                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagação de contexto           | Dois contextos distintos: o `ContextManager` do nexus (definido no middleware) alimenta `ResolutionStrategy` + DI por tenant; o contexto de autenticação de `@kysera/rls` (definido via `rlsContext.runAsync`) alimenta as regras `@Filter`/`@Allow` de RLS. As chaves de cache/limite de taxa vêm dos argumentos do método |
| Contorno de RLS                  | `@BypassRLS` é estrutural — cada caso de uso precisa de uma justificativa por escrito; combine com um log de auditoria |
| Prefixo de chave de cache        | Sempre incorpore o tenant no `keyGenerator` (a partir de um argumento do método) — nunca use um ID bruto como chave |
| Banco de dados por tenant (avançado) | Para isolamento físico, registre várias conexões nomeadas (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + o provedor contextual escolhe a correta |
| Chave de limite de taxa          | A chave no escopo do tenant impede que um tenant esgote a cota de outro                             |
| Claims do JWT                    | `tenantId` e `tier` devem ser claims assinadas no JWT — elas não podem ser fornecidas pelo cliente   |
| Pureza de estratégia             | `applies`/`select` de uma `ResolutionStrategy` (e `provide` de um provedor) devem ser funções puras do contexto — efeitos colaterais as tornam impossíveis de testar e dependentes de ordem |

## Checklist de produção {#production-checklist}

- [ ] **O JWT carrega `tenantId` e `tier` como claims assinadas** (não fornecidas por cabeçalho)
- [ ] **Todo repositório possui `@Filter` para escopo do tenant** OU `@BypassRLS` justificado
- [ ] **Toda chave de cache inclui o prefixo do tenant** — sem exceções
- [ ] **As chaves de limite de taxa incluem o prefixo do tenant** — o mesmo critério
- [ ] **`STORAGE` (ou outros provedores condicionais ao tenant) resolvidos por requisição** (escopo por requisição) — um `Singleton` colocaria em cache a instância do primeiro tenant para todo mundo
- [ ] **Consultas entre tenants (fluxos administrativos) auditadas** — toda chamada a `@BypassRLS` registrada em log
- [ ] **As chaves de contexto `TENANT_ID` e `USER_TIER` definidas em um único lugar** e importadas em todo o projeto — erros de digitação nas chaves quebram o isolamento silenciosamente
- [ ] **Testes de integração cobrem tentativas entre tenants** — garanta que tentativas de vazamento recebam resultados vazios, e não acesso

## Antipadrões específicos de multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Fazer cache sem prefixo de tenant.** Acerto de cache do tenant A
  retornado para o tenant B. Fácil de passar despercebido em revisões
  de código; capture com uma regra de lint que exija `keyGenerator` em
  `@Cacheable`.
- **Provedores contextuais `Singleton`.** A instância do primeiro tenant
  fica em cache para sempre. Use sempre `Scope.Request`.
- **Conexões de banco de dados por tenant sem limites de pool.** Um pod
  com 100 tenants × máximo de 20 no pool = 2_000 conexões; o Postgres
  rejeita após algumas centenas.
- **`@BypassRLS` sem trilha de auditoria.** Use um decorador de
  auditoria por método que registre toda chamada de bypass.
- **`tenantId` vindo de um cabeçalho.** Fácil de falsificar. Sempre
  derive a partir de claims assinadas no JWT.

## Veja também {#see-also}

- [Stack de serviço de API](./api-service.md) — a base que esta receita estende
- [DI / Injeção Contextual](../di/contextual-injection.md) — o padrão subjacente
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` para chaves por tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — planos em camadas
