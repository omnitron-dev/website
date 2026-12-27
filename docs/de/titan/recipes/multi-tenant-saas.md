---
sidebar_position: 6
id: "de/titan/recipes/multi-tenant-saas"
slug: "/de/docs/titan/recipes/multi-tenant-saas"
title: "Mandantenfähiges SaaS"
description: "Mandantenisolierte Datenbank (RLS), kontextbezogene Injection pro Mandant, mandantenspezifische Rate-Limits."
locale: "de"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# Mandantenfähiges SaaS {#multi-tenant-saas}

Ein SaaS-Backend, bei dem ein einzelner Prozess viele Mandanten (Tenants) bedient und **keinesfalls** Daten zwischen ihnen preisgeben darf. Drei tragende Grundbausteine machen dies sicher und ergonomisch:

1. **Row-Level Security in der Datenbank.** Jede Abfrage wird
   automatisch auf den aktuellen Mandanten eingeschränkt.
2. **Kontextbezogene Injection im DI-Container.** Dasselbe
   Service-Token kann unterschiedliche mandantenspezifische Provider
   auflösen, ohne dass Ihr Code dies wissen muss.
3. **Mandantenspezifische Rate-Limits.** Free-/Pro-/Enterprise-Tarife
   pro Mandant, nicht pro Prozess.

Dieses Rezept erweitert den [API-Service-Stack](./api-service.md) —
lesen Sie diesen zuerst; die Unterschiede hier sind darauf aufbauende
Muster zur Mandantenisolation.

## Aufbau {#shape}

- **Identität → Mandant.** Das JWT enthält `tenantId`; die
  Auth-Middleware setzt diese im Request-Kontext.
- **RLS bei jeder Abfrage.** `@Policy`, `@Filter`, `@Allow`, `@Deny`
  auf Repositories schränken Ergebnisse nach `tenantId` ein.
- **Mandantenspezifische Auflösung.** Ein `STORAGE`-Token wird für
  Enterprise-Mandanten zu S3 aufgelöst, für den Free-Tarif zur lokalen
  Festplatte — derselbe Code, unterschiedliches Backend.
- **Tarifgestaffelte Limits.** Das Rate-Limit jedes Mandanten spiegelt
  seinen Tarif wider.
- **Mandantenspezifische Cache-Schlüssel.** Cache-Schlüssel enthalten
  das Mandanten-Präfix, sodass Lesezugriffe niemals Mandantengrenzen
  überschreiten.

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

Ein benutzerdefinierter Schritt in der Auth-Middleware, der nach der
JWT-Verifizierung die `tenantId` im Request-Kontext hinterlegt:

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

Binden Sie ihn als Netron-Middleware (oder in Ihrem Transport-Adapter)
ein, sodass er vor jeder `@Service`-Methode ausgeführt wird.

## Mandantenspezifische DI — kontextbezogene Provider {#per-tenant-di--contextual-providers}

Die Absicht: Ein einzelnes `STORAGE`-Token wird für Enterprise-Mandanten
zu S3 aufgelöst und für den Free-Tarif zur lokalen Festplatte — derselbe
Service-Code, unterschiedliches Backend, keine `if`-Anweisungen, die in
die Geschäftslogik eindringen.

`createContextAwareProvider` ist ein Identity-Helper über dem Interface
`ContextAwareProvider` — ein einzelnes Objekt mit einer
`provide(context)`-Methode und einem optionalen `canProvide(context)`-Guard
(`createContextAwareProvider` in `packages/titan/src/nexus/context.ts`). Es gibt **kein**
`strategies`-Array und **keinen** `factory`-Schlüssel; die Verzweigung liegt
innerhalb von `provide`, und der Mandant wird aus dem `metadata`-Feld des
Auflösungskontexts gelesen:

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

Der Mandant landet in `context.metadata`, weil
`ContextManager.createResolutionContext` den aktiven
`ContextProvider` in `metadata` einfügt (sodass die von Ihrer Middleware
gesetzte `TENANT_ID` sowie das eingebaute `ContextKeys.Tenant` dort
sichtbar sind). Die eingebauten `ResolutionStrategy`-Klassen (`TenantStrategy` usw.)
sind ein **separater** Mechanismus — `ContextManager.selectProvider()` nutzt sie,
um zwischen *mehreren* registrierten Providern auszuwählen; sie werden nicht an
`createContextAwareProvider` übergeben.

Lösen Sie `storageProvider` in **`Scope.Request`** auf, damit der
`provide`-Callback pro Request erneut ausgeführt wird (ein `Singleton`
würde das Backend des ersten Mandanten für alle zwischenspeichern). Siehe
[DI / Kontextbezogene Injection](../di/contextual-injection.md) für das
vollständige Modell kontextbezogener Provider, `@InjectContext` und das
Schreiben einer eigenen `ResolutionStrategy`.

## RLS für jedes Repository {#rls-on-every-repository}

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

Der RLS-Kontext wird mit `rlsContext.runAsync(...)` (aus
`@kysera/rls`) um die Abfrage herum eingerichtet — verdrahten Sie dies in
Ihrer Auth-Middleware, sodass jeder Request innerhalb des Kontexts seines
Mandanten ausgeführt wird:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Jede reguläre Abfrage über `OrdersRepository` wird dann auf den Mandanten
im aktiven RLS-Kontext eingeschränkt. `@BypassRLS` ist der explizite
Notausgang für mandantenübergreifende Operationen — jede Verwendung sollte
auditiert werden.

> Die Durchsetzung von RLS erfordert, dass das Kysera-`rlsPlugin` auf der
> Verbindung aktiv ist (fügen Sie es zu `kysera.plugins` hinzu). Die
> Decorators `@Policy`/`@Filter`/`@Allow`/`@Deny` deklarieren die Regeln;
> das Plugin setzt sie durch.

## Mandantenspezifische Cache-Schlüssel {#tenant-scoped-cache-keys}

Die Callbacks `keyGenerator`/`tags` von `@Cacheable` erhalten die
**Methodenargumente** (`(...args)`), keinen umgebenden Kontext. Daher muss
die `tenantId`, die dem Schlüssel vorangestellt wird, über die Argumente
erreichbar sein — der einfachste Vertrag ist, sie explizit zu übergeben:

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

Cache-Schlüssel erhalten `tenantId` als Präfix; ein Cache-Treffer für
Mandant A **kann nicht** an Mandant B zurückgegeben werden. (Wenn Sie den
Mandanten lieber aus dem Request-Kontext statt aus einem Parameter ableiten
möchten, lesen Sie ihn innerhalb des Methodenrumpfs aus dem
Nexus-`ContextManager` und erstellen Sie den Schlüssel über `keyPrefix` +
ein Per-Call-Cache-Handle anstelle von `keyGenerator`.)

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

In Ihrem Service: `@RateLimit` akzeptiert ausschließlich ein Optionsobjekt;
`keyGenerator` erhält die Methodenargumente (keinen Kontext) und `tier` ist
ein Tarifname als String. Übergeben Sie den Mandanten (und dessen aufgelösten
Tarif) als Argumente:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Der Decorator benötigt außerdem den Limiter injiziert als `__rateLimitService__`
> (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — siehe den API-Service-Stack —
> andernfalls lässt er stillschweigend jeden Request passieren.

## Hinweise zur modulübergreifenden Verdrahtung {#cross-module-wiring-notes}

| Aspekt                                     | Detail zur Verdrahtung                                                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kontext-Propagation                        | Zwei getrennte Kontexte: Der Nexus-`ContextManager` (in der Middleware gesetzt) speist `ResolutionStrategy` + mandantenspezifische DI; der `@kysera/rls`-Auth-Kontext (gesetzt über `rlsContext.runAsync`) speist die RLS-Regeln `@Filter`/`@Allow`. Cache-/Rate-Limit-Schlüssel stammen aus den Methodenargumenten |
| RLS-Bypass                                 | `@BypassRLS` ist strukturell — jeder Anwendungsfall erfordert eine schriftliche Begründung; kombinieren Sie ihn mit einem Audit-Log                                                     |
| Präfix für Cache-Schlüssel                 | Binden Sie den Mandanten im `keyGenerator` immer mit ein (aus einem Methodenargument) — verwenden Sie niemals nur eine rohe ID als Schlüssel                                             |
| Mandantenspezifische Datenbank (erweitert) | Für physische Isolation registrieren Sie mehrere benannte Verbindungen (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`), und ein kontextbezogener Provider wählt die richtige aus |
| Rate-Limit-Schlüssel                       | Ein mandantenspezifischer Schlüssel verhindert, dass ein Mandant das Kontingent eines anderen erschöpft                                                                                 |
| JWT-Claims                                 | `tenantId` und `tier` müssen signierte Claims im JWT sein — sie dürfen nicht vom Client geliefert werden                                                                                |
| Reinheit von Strategien                    | `applies`/`select` einer `ResolutionStrategy` (sowie `provide` eines Providers) müssen reine Funktionen des Kontexts sein — Seiteneffekte machen sie untestbar und reihenfolgeabhängig |

## Produktions-Checkliste {#production-checklist}

- [ ] **JWT enthält `tenantId` und `tier` als signierte Claims** (nicht per Header übergeben)
- [ ] **Jedes Repository besitzt `@Filter` für den Mandanten-Scope** ODER ein begründetes `@BypassRLS`
- [ ] **Jeder Cache-Schlüssel enthält das Mandanten-Präfix** — ausnahmslos
- [ ] **Rate-Limit-Schlüssel enthalten das Mandanten-Präfix** — ebenso ausnahmslos
- [ ] **`STORAGE` (oder andere mandantenabhängige Provider) werden pro Request aufgelöst** (Per-Request-Scope) — ein `Singleton` würde die Instanz des ersten Mandanten für alle zwischenspeichern
- [ ] **Mandantenübergreifende Abfragen (Admin-Flows) werden auditiert** — jeder `@BypassRLS`-Aufruf wird protokolliert
- [ ] **Kontextschlüssel `TENANT_ID` und `USER_TIER` sind an einer Stelle definiert** und werden überall importiert — Tippfehler in Schlüsseln brechen die Isolation lautlos
- [ ] **Integrationstests decken mandantenübergreifende Zugriffsversuche ab** — stellen Sie sicher, dass Leckage-Versuche leere Ergebnisse erhalten, keinen Zugriff

## Mandantenspezifische Anti-Patterns {#anti-patterns-specific-to-multi-tenant}

- **Caching ohne Mandanten-Präfix.** Ein Cache-Treffer für Mandant A wird
  an Mandant B zurückgegeben. Im Code-Review leicht zu übersehen; fangen Sie
  dies mit einer Lint-Regel ab, die `keyGenerator` bei `@Cacheable` vorschreibt.
- **`Singleton` bei kontextbezogenen Providern.** Die Instanz des ersten
  Mandanten wird dauerhaft zwischengespeichert. Verwenden Sie immer `Scope.Request`.
- **Mandantenspezifische Datenbankverbindungen ohne Pool-Limits.** Ein Pod
  mit 100 Mandanten × max. Poolgröße 20 = 2.000 Verbindungen; Postgres weist
  Verbindungen nach einigen Hundert ab.
- **`@BypassRLS` ohne Audit-Trail.** Verwenden Sie einen Audit-Decorator pro
  Methode, der jeden Bypass-Aufruf protokolliert.
- **`tenantId` aus einem Header.** Leicht zu fälschen. Leiten Sie sie immer
  aus signierten JWT-Claims ab.

## Siehe auch {#see-also}

- [API-Service-Stack](./api-service.md) — die Grundlage, die dieses Rezept erweitert
- [DI / Kontextbezogene Injection](../di/contextual-injection.md) — das zugrunde liegende Muster
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` für mandantenspezifische Schlüssel
- [`titan-ratelimit`](../modules/ratelimit.mdx) — gestaffelte Tarife
