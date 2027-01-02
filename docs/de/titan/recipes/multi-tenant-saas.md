---
sidebar_position: 6
id: "de/titan/recipes/multi-tenant-saas"
slug: "/de/docs/titan/recipes/multi-tenant-saas"
title: "Mandantenfähiges SaaS"
description: "Mandantenisolierte Datenbank (RLS), kontextbezogene Injection pro Mandant, mandantenbezogene Rate-Limits."
locale: "de"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# Mandantenfähiges SaaS {#multi-tenant-saas}

Ein SaaS-Backend, bei dem ein einzelner Prozess viele Mandanten bedient und **keinesfalls** Daten zwischen ihnen preisgeben darf. Drei tragende Bausteine machen dies sicher und ergonomisch:

1. **Row-Level Security in der Datenbank.** Jede Abfrage wird automatisch auf den aktuellen Mandanten eingeschränkt.
2. **Kontextbezogene Injection im DI-Container.** Dasselbe Service-Token kann unterschiedliche Provider pro Mandant auflösen, ohne dass Ihr Code davon weiß.
3. **Mandantenbezogene Rate-Limits.** Free-, Pro- und Enterprise-Tarife pro Mandant, nicht pro Prozess.

Dieses Rezept erweitert den [API-Service-Stack](./api-service.md) — lesen Sie diesen zuerst; die Unterschiede hier bestehen in den darüber gelegten Mustern zur Mandantenisolation.

## Struktur {#shape}

- **Identität → Mandant.** Das JWT enthält `tenantId`; die Auth-Middleware setzt sie im Request-Kontext.
- **RLS bei jeder Abfrage.** `@Policy`, `@Filter`, `@Allow`, `@Deny` auf Repositories schränken Ergebnisse anhand von `tenantId` ein.
- **Auflösung pro Mandant.** Ein `STORAGE`-Token wird für Enterprise-Mandanten zu S3 und für den Free-Tarif zu einer lokalen Festplatte aufgelöst — derselbe Code, unterschiedliches Backend.
- **Abgestufte Limits.** Das Rate-Limit jedes Mandanten spiegelt seinen Tarif wider.
- **Cache-Keys pro Mandant.** Cache-Keys enthalten das Mandantenpräfix, sodass Lesezugriffe niemals mandantenübergreifend erfolgen.

## Architektur {#architecture}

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

## Den Mandantenkontext setzen {#setting-the-tenant-context}

Ein benutzerdefinierter Auth-Middleware-Schritt, der nach der JWT-Verifizierung die `tenantId` in den Request-Kontext schreibt:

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

Binden Sie ihn als Netron-Middleware (oder in Ihrem Transport-Adapter) ein, damit er vor jeder `@Service`-Methode ausgeführt wird.

## DI pro Mandant — kontextbezogene Provider {#per-tenant-di--contextual-providers}

Die Idee: Ein einzelnes `STORAGE`-Token wird für Enterprise-Mandanten zu S3 und für den Free-Tarif zu einer lokalen Festplatte aufgelöst — derselbe Service-Code, unterschiedliches Backend, ohne dass `if`-Anweisungen in die Geschäftslogik sickern.

Registrieren Sie `STORAGE` in Nexus als **`Scope.Request`-Factory-Provider**, der `USER_TIER` aus dem aktiven Scoped-Kontext liest (`Scope.Singleton` würde das Backend des ersten Mandanten für alle cachen):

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

> **`createContextAwareProvider` vs. Nexus-`Container`-Provider:**
> `createContextAwareProvider` (aus `@omnitron-dev/titan/nexus`) erstellt ein
> `ContextAwareProvider`-Objekt (`{ provide(context), canProvide?(context) }`)
> für `ContextManager.selectProvider(...)` und `ResolutionStrategy`-Klassen
> (`TenantStrategy` usw.), anstatt direkt als `Container`-Provider-Definition
> übergeben zu werden. Wenn Sie `createContextAwareProvider` mit
> `ContextManager.createResolutionContext()` verwenden, lesen Sie `USER_TIER` über
> `getContextManager().getCurrentContext().get(USER_TIER)` (und nicht über einen
> untypisierten `'tenant'`-Key) aus dem aktiven Kontext. Unter
> [DI / Kontextbezogene Injection](../di/contextual-injection.md) finden Sie das vollständige
> Modell für kontextbezogene Provider, `@InjectContext` und das Schreiben einer eigenen
> `ResolutionStrategy`.

## RLS auf jedem Repository {#rls-on-every-repository}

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

Der RLS-Kontext wird mit `rlsContext.runAsync(...)` (aus `@kysera/rls`) um die Abfrage herum aufgebaut — binden Sie ihn über Ihre Auth-Middleware ein, sodass jeder Request innerhalb des Kontexts seines Mandanten ausgeführt wird:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Jede reguläre Abfrage über `OrdersRepository` ist dann auf den Mandanten im aktiven RLS-Kontext beschränkt. `@BypassRLS` ist die explizite Ausstiegsklausel für mandantenübergreifende Operationen — jede Verwendung sollte auditiert werden.

> Die Durchsetzung von RLS setzt voraus, dass das Kysera-Plugin `rlsPlugin` auf der
> Verbindung aktiv ist (fügen Sie es zu `kysera.plugins` hinzu). Die Dekoratoren `@Policy`/`@Filter`/
> `@Allow`/`@Deny` deklarieren die Regeln; das Plugin setzt sie durch.

## Mandantenbezogene Cache-Keys {#tenant-scoped-cache-keys}

Die Callbacks `keyGenerator`/`tags` von `@Cacheable` erhalten die **Methodenargumente** (`(...args)`), keinen umgebenden Kontext. Daher muss die `tenantId`, die dem Key vorangestellt wird, über die Argumente erreichbar sein — der einfachste Vertrag besteht darin, sie explizit zu übergeben:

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

Cache-Keys erhalten `tenantId` als Präfix; ein Cache-Treffer für Mandant A **kann nicht** an Mandant B zurückgegeben werden. (Wenn Sie den Mandanten lieber aus dem Request-Kontext statt über einen Parameter ableiten möchten, lesen Sie ihn im Methodenrumpf aus dem nexus-`ContextManager` aus und erstellen Sie den Key mit `keyPrefix` + einem Per-Call-Cache-Handle anstelle von `keyGenerator`.)

## Rate-Limits nach Mandanten-Tarif {#tenant-tier-rate-limits}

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

In Ihrem Service. `@RateLimit` akzeptiert ausschließlich ein Optionsobjekt; `keyGenerator` erhält die Methodenargumente (keinen Kontext), und `tier` ist ein String mit dem Tarifnamen. Übergeben Sie den Mandanten (und seinen aufgelösten Tarif) als Argumente:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` prüft zuerst `this.__rateLimitService__` und fällt andernfalls auf den von
> `TitanRateLimitModule` bereitgestellten umgebenden `RateLimitService` zurück (das Injizieren von
> `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__`
> macht die Abhängigkeit explizit und ist erforderlich, wenn der Code außerhalb von
> `TitanRateLimitModule` ausgeführt wird).

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt | Verdrahtungsdetail |
| ------ | ------------------ |
| Kontextweitergabe | Zwei getrennte Kontexte: Der nexus-`ContextManager` (in der Middleware gesetzt) speist `ResolutionStrategy` + DI pro Mandant; der `@kysera/rls`-Auth-Kontext (gesetzt über `rlsContext.runAsync`) speist RLS-`@Filter`/`@Allow`-Regeln. Cache-/Rate-Limit-Keys stammen aus Methodenargumenten |
| RLS-Umgehung | `@BypassRLS` ist strukturell — jeder Anwendungsfall benötigt eine schriftliche Begründung; kombinieren Sie ihn mit einem Audit-Log |
| Cache-Key-Präfix | Binden Sie den Mandanten über `keyGenerator` (aus einem Methodenargument) immer in den Key ein — verwenden Sie niemals eine rohe ID als Key |
| Datenbank pro Mandant (Fortgeschritten) | Für physische Isolation registrieren Sie mehrere benannte Verbindungen (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + ein kontextbezogener Provider wählt die richtige aus |
| Rate-Limit-Key | Ein mandantenbezogener Key verhindert, dass ein Mandant das Kontingent eines anderen aufbraucht |
| JWT-Claims | `tenantId` und `tier` müssen signierte Claims im JWT sein — sie dürfen nicht vom Client übermittelt werden |
| Reinheit der Strategie | `applies`/`select` einer `ResolutionStrategy` (und `provide` eines Providers) müssen reine Funktionen des Kontexts sein — Seiteneffekte machen sie untestbar und reihenfolgeabhängig |

## Produktions-Checkliste {#production-checklist}

- [ ] **Das JWT enthält `tenantId` und `tier` als signierte Claims** (nicht per Header übermittelt)
- [ ] **Jedes Repository hat `@Filter` für den Mandanten-Scope** ODER `@BypassRLS` ist begründet
- [ ] **Jeder Cache-Key enthält das Mandantenpräfix** — ohne Ausnahmen
- [ ] **Rate-Limit-Keys enthalten das Mandantenpräfix** — ebenso
- [ ] **`STORAGE` (oder andere mandantenabhängige Provider) werden pro Request aufgelöst** (Per-Request-Scope) — ein `Singleton` würde die Instanz des ersten Mandanten für alle cachen
- [ ] **Mandantenübergreifende Abfragen (Admin-Flows) werden auditiert** — jeder `@BypassRLS`-Aufruf wird protokolliert
- [ ] **Die Kontext-Keys `TENANT_ID` und `USER_TIER` sind an einer einzigen Stelle definiert** und werden überall importiert — Tippfehler in Keys untergraben die Isolation stillschweigend
- [ ] **Integrationstests decken mandantenübergreifende Zugriffsversuche ab** — prüfen Sie, dass Datenleck-Versuche leere Ergebnisse und keinen Zugriff liefern

## Spezifische Anti-Patterns für Mandantenfähigkeit {#anti-patterns-specific-to-multi-tenant}

- **Caching ohne Mandantenpräfix.** Ein Cache-Treffer für Mandant A wird an Mandant B zurückgegeben. Im Code-Review leicht zu übersehen; fangen Sie dies mit einer Lint-Regel ab, die `keyGenerator` bei `@Cacheable` vorschreibt.
- **`Singleton`-kontextbezogene Provider.** Die Instanz des ersten Mandanten wird für immer gecacht. Verwenden Sie immer `Scope.Request`.
- **Datenbankverbindungen pro Mandant ohne Pool-Limits.** Ein Pod mit 100 Mandanten × Pool-Maximum 20 = 2.000 Verbindungen; Postgres lehnt nach einigen Hundert ab.
- **`@BypassRLS` ohne Audit-Trail.** Verwenden Sie einen Audit-Dekorator pro Methode, der jeden Bypass-Aufruf protokolliert.
- **`tenantId` aus einem Header.** Leicht zu fälschen. Leiten Sie sie immer aus signierten JWT-Claims ab.

## Siehe auch {#see-also}

- [API-Service-Stack](./api-service.md) — die Basis, die dieses Rezept erweitert
- [DI / Kontextbezogene Injection](../di/contextual-injection.md) — das zugrunde liegende Muster
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` für mandantenbezogene Keys
- [`titan-ratelimit`](../modules/ratelimit.mdx) — abgestufte Tarife
