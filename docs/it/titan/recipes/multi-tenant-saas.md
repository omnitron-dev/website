---
sidebar_position: 6
id: "it/titan/recipes/multi-tenant-saas"
slug: "/it/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multi-tenant"
description: "Database isolato per tenant (RLS), injection contestuale per tenant e rate limit a livello di tenant."
locale: "it"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# SaaS multi-tenant {#multi-tenant-saas}

Un backend SaaS in cui un singolo processo serve molti tenant e **non deve**
far trapelare dati tra l'uno e l'altro. Tre primitive fondamentali rendono
tutto questo sicuro ed ergonomico:

1. **Row-level security sul database.** Ogni query
   viene automaticamente vincolata al tenant corrente.
2. **Contextual injection nel container DI.** Lo stesso
   token di servizio può risolvere provider diversi per ciascun tenant
   senza che il tuo codice se ne accorga.
3. **Rate limit con ambito per tenant.** Piani free / pro / enterprise
   per tenant, non per processo.

Questa ricetta estende lo [stack per servizi API](./api-service.md) —
leggilo prima; le differenze qui presenti sono pattern di isolamento
dei tenant applicati sopra di esso.

## Struttura {#shape}

- **Identità → tenant.** Il JWT trasporta `tenantId`; il middleware
  di autenticazione lo imposta nel contesto della richiesta.
- **RLS su ogni query.** `@Policy`, `@Filter`, `@Allow`, `@Deny`
  sui repository filtrano i risultati in base a `tenantId`.
- **Risoluzione per tenant.** Un token `STORAGE` si risolve su S3
  per i tenant enterprise e su disco locale per il piano free — stesso
  codice, backend diverso.
- **Limiti per piano.** Il rate limit di ciascun tenant riflette il suo piano.
- **Chiavi di cache per tenant.** Le chiavi di cache includono il prefisso
  del tenant, così le letture non attraversano mai i confini tra tenant.

## Architettura {#architecture}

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

## Impostazione del contesto del tenant {#setting-the-tenant-context}

Passaggio personalizzato del middleware di autenticazione che, dopo la verifica del JWT, imposta il
`tenantId` nel contesto della richiesta:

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

Collegalo come middleware Netron (oppure nel tuo transport adapter), così da
essere eseguito prima di ogni metodo `@Service`.

## DI per tenant — provider contestuali {#per-tenant-di--contextual-providers}

L'obiettivo: un singolo token `STORAGE` si risolve su S3 per i tenant
enterprise e su disco locale per il piano free — stesso codice di servizio, backend
diverso, nessuna istruzione `if` che finisca nella logica di business.

`createContextAwareProvider` è un helper di identità sull'interfaccia
`ContextAwareProvider` — un singolo oggetto con un metodo
`provide(context)` e una guardia opzionale `canProvide(context)`
(`createContextAwareProvider` in `packages/titan/src/nexus/context.ts`). **Non** esiste alcun
array `strategies` né alcuna chiave `factory`; la diramazione risiede dentro
`provide`, e il tenant viene letto dai `metadata` del contesto di risoluzione:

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

Il tenant finisce in `context.metadata` perché
`ContextManager.createResolutionContext` incorpora il `ContextProvider`
attivo all'interno di `metadata` (quindi il `TENANT_ID` impostato dal tuo middleware,
oltre al built-in `ContextKeys.Tenant`, sono visibili lì). Le classi
built-in `ResolutionStrategy` (`TenantStrategy`, ecc.) costituiscono un meccanismo
**separato** — `ContextManager.selectProvider()` le usa per scegliere tra
*diversi* provider registrati; non vengono passate a
`createContextAwareProvider`.

Risolvi `storageProvider` in **`Scope.Request`** in modo che la callback `provide`
venga rieseguita a ogni richiesta (un `Singleton` memorizzerebbe in cache il backend
del primo tenant per tutti). Consulta
[DI / Contextual Injection](../di/contextual-injection.md) per il modello completo
dei provider contestuali, `@InjectContext` e la scrittura di una
`ResolutionStrategy` personalizzata.

## RLS su ogni repository {#rls-on-every-repository}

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

Il contesto RLS viene stabilito con `rlsContext.runAsync(...)` (da
`@kysera/rls`) attorno alla query — collegalo dal tuo middleware di autenticazione in modo che
ogni richiesta venga eseguita all'interno del contesto del proprio tenant:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Ogni query ordinaria attraverso `OrdersRepository` viene quindi vincolata al
tenant presente nel contesto RLS attivo. `@BypassRLS` è la via di fuga esplicita
per operazioni cross-tenant — ogni suo utilizzo dovrebbe essere sottoposto ad audit.

> L'applicazione delle regole RLS richiede che il `rlsPlugin` di Kysera sia attivo sulla
> connessione (aggiungilo a `kysera.plugins`). I decoratori `@Policy`/`@Filter`/
> `@Allow`/`@Deny` dichiarano le regole; il plugin le applica.

## Chiavi di cache con ambito per tenant {#tenant-scoped-cache-keys}

Le callback `keyGenerator`/`tags` di `@Cacheable` ricevono gli **argomenti del
metodo** (`(...args)`), non un contesto ambientale. Pertanto il `tenantId`
con cui viene prefissata la chiave deve essere raggiungibile dagli argomenti — il contratto
più semplice consiste nel passarlo esplicitamente:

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

Le chiavi di cache hanno il prefisso `tenantId`; un cache hit per il tenant A
**non può** essere restituito al tenant B. (Se preferisci ricavare il
tenant dal contesto della richiesta invece che da un parametro, leggilo dal
`ContextManager` di nexus all'interno del corpo del metodo e costruisci la chiave
con `keyPrefix` + un handle di cache per singola chiamata invece di `keyGenerator`.)

## Rate limit per piano del tenant {#tenant-tier-rate-limits}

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

Nel tuo servizio. `@RateLimit` accetta solo un oggetto di opzioni; `keyGenerator`
riceve gli argomenti del metodo (non un contesto) e `tier` è una stringa con il nome
del piano. Passa il tenant (e il relativo piano risolto) come argomenti:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Il decoratore richiede anche che il limiter sia iniettato come `__rateLimitService__`
> (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — vedi lo stack per servizi API — altrimenti
> consente silenziosamente ogni richiesta.

## Note sul collegamento tra moduli {#cross-module-wiring-notes}

| Aspetto                          | Dettaglio di collegamento                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Propagazione del contesto        | Due contesti distinti: il `ContextManager` di nexus (impostato nel middleware) alimenta `ResolutionStrategy` + la DI per tenant; il contesto di autenticazione `@kysera/rls` (impostato tramite `rlsContext.runAsync`) alimenta le regole RLS `@Filter`/`@Allow`. Le chiavi di cache/rate-limit provengono dagli argomenti del metodo |
| Bypass RLS                       | `@BypassRLS` è strutturale — ogni caso d'uso richiede una giustificazione scritta; abbinalo a un log di audit |
| Prefisso chiave di cache         | Includi sempre il tenant in `keyGenerator` (da un argomento del metodo) — non usare mai un ID grezzo come chiave |
| Database per tenant (avanzato)   | Per l'isolamento fisico, registra più connessioni nominate (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + un provider contestuale che seleziona quella giusta |
| Chiave di rate-limit             | Una chiave con ambito per tenant impedisce a un tenant di esaurire la quota di un altro             |
| Claim JWT                        | `tenantId` e `tier` devono essere claim firmati nel JWT — non possono essere forniti dal client      |
| Purezza della strategia          | `applies`/`select` di una `ResolutionStrategy` (e `provide` di un provider) devono essere funzioni pure del contesto — i side effect le rendono non testabili e dipendenti dall'ordine |

## Checklist per la produzione {#production-checklist}

- [ ] **Il JWT trasporta `tenantId` e `tier` come claim firmati** (non forniti tramite header)
- [ ] **Ogni repository ha `@Filter` per l'ambito del tenant** OPPURE `@BypassRLS` giustificato
- [ ] **Ogni chiave di cache include il prefisso del tenant** — nessuna eccezione
- [ ] **Le chiavi di rate-limit includono il prefisso del tenant** — stesso principio
- [ ] **`STORAGE` (o altri provider condizionati dal tenant) risolti per richiesta** (scope per richiesta) — un `Singleton` memorizzerebbe in cache l'istanza del primo tenant per tutti
- [ ] **Query cross-tenant (flussi admin) sottoposte ad audit** — ogni chiamata `@BypassRLS` registrata nei log
- [ ] **Le chiavi di contesto `TENANT_ID` e `USER_TIER` definite in un unico posto** e importate ovunque — errori di battitura nelle chiavi compromettono silenziosamente l'isolamento
- [ ] **I test di integrazione coprono i tentativi cross-tenant** — verifica che i tentativi di fuga ottengano risultati vuoti, non l'accesso

## Anti-pattern specifici del multi-tenant {#anti-patterns-specific-to-multi-tenant}

- **Caching senza prefisso del tenant.** Un cache hit per il tenant A restituito
  al tenant B. Facile da non notare in code review; intercettalo con una regola
  di lint che richieda `keyGenerator` su `@Cacheable`.
- **Provider contestuali `Singleton`.** L'istanza del primo tenant resta
  in cache per sempre. Usa sempre `Scope.Request`.
- **Connessioni al database per tenant senza limiti di pool.** Un pod
  con 100 tenant × pool max 20 = 2_000 connessioni; Postgres
  rifiuta dopo poche centinaia.
- **`@BypassRLS` senza audit trail.** Usa un decoratore di audit
  per metodo che registri ogni chiamata di bypass.
- **`tenantId` da un header.** Facilmente falsificabile. Ricavalo sempre dai
  claim firmati del JWT.

## Vedi anche {#see-also}

- [Stack per servizi API](./api-service.md) — la base che questa ricetta estende
- [DI / Contextual Injection](../di/contextual-injection.md) — il pattern sottostante
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` per chiavi per tenant
- [`titan-ratelimit`](../modules/ratelimit.mdx) — piani a livelli
