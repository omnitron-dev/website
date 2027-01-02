---
sidebar_position: 6
id: "es/titan/recipes/multi-tenant-saas"
slug: "/es/docs/titan/recipes/multi-tenant-saas"
title: "SaaS multiinquilino"
description: "Base de datos aislada por inquilino (RLS), inyección contextual por inquilino y límites de tasa por inquilino."
locale: "es"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# SaaS multiinquilino {#multi-tenant-saas}

Un backend SaaS donde un único proceso da servicio a múltiples inquilinos y **no debe** filtrar datos entre ellos. Tres primitivas fundamentales hacen que esto sea seguro y ergonómico:

1. **Seguridad a nivel de fila en la base de datos.** Cada consulta se restringe automáticamente al inquilino actual.
2. **Inyección contextual en el contenedor de DI.** El mismo token de servicio puede resolver distintos proveedores por inquilino sin que tu código lo sepa.
3. **Límites de tasa por inquilino.** Niveles free / pro / enterprise por inquilino, no por proceso.

Esta receta amplía la [pila de servicios de API](./api-service.md) — léela primero; las diferencias aquí son patrones de aislamiento de inquilinos superpuestos encima.

## Estructura {#shape}

- **Identidad → inquilino.** El JWT transporta `tenantId`; el middleware de autenticación lo establece en el contexto de la solicitud.
- **RLS en cada consulta.** `@Policy`, `@Filter`, `@Allow` y `@Deny` en los repositorios restringen los resultados por `tenantId`.
- **Resolución por inquilino.** Un token `STORAGE` se resuelve a S3 para inquilinos enterprise y a disco local para el nivel gratuito — mismo código, distinto backend.
- **Límites por niveles.** El límite de tasa de cada inquilino refleja su plan.
- **Claves de caché por inquilino.** Las claves de caché incluyen el prefijo del inquilino para que las lecturas nunca se crucen entre inquilinos.

## Arquitectura {#architecture}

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

## Configuración del contexto del inquilino {#setting-the-tenant-context}

Paso personalizado del middleware de autenticación que, tras verificar el JWT, registra el `tenantId` en el contexto de la solicitud:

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

Conéctalo como un middleware de Netron (o en tu adaptador de transporte) para que se ejecute antes de cada método `@Service`.

## DI por inquilino — proveedores contextuales {#per-tenant-di--contextual-providers}

La intención: un único token `STORAGE` se resuelve a S3 para inquilinos enterprise y a disco local para el nivel gratuito — mismo código de servicio, distinto backend, sin sentencias `if` filtrándose en la lógica de negocio.

Registra `STORAGE` en Nexus como un **proveedor de fábrica `Scope.Request`** que lee `USER_TIER` del contexto con alcance activo (`Scope.Singleton` almacenaría en caché el backend del primer inquilino para todos):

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

> **`createContextAwareProvider` frente a proveedores de `Container` de Nexus:**
> `createContextAwareProvider` (de `@omnitron-dev/titan/nexus`) construye un objeto `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`) para `ContextManager.selectProvider(...)` y clases `ResolutionStrategy` (`TenantStrategy`, etc.), en lugar de pasarse directamente como una definición de proveedor de `Container`. Al usar `createContextAwareProvider` con `ContextManager.createResolutionContext()`, lee `USER_TIER` mediante `getContextManager().getCurrentContext().get(USER_TIER)` (no con una clave `'tenant'` sin tipar) desde el contexto activo. Consulta [DI / Inyección contextual](../di/contextual-injection.md) para ver el modelo completo de proveedores contextuales, `@InjectContext` y cómo escribir una `ResolutionStrategy` personalizada.

## RLS en cada repositorio {#rls-on-every-repository}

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

El contexto de RLS se establece con `rlsContext.runAsync(...)` (de `@kysera/rls`) alrededor de la consulta — conéctalo desde tu middleware de autenticación para que cada solicitud se ejecute dentro del contexto de su inquilino:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Cada consulta normal a través de `OrdersRepository` queda entonces restringida al inquilino del contexto de RLS activo. `@BypassRLS` es la vía de escape explícita para operaciones entre inquilinos — cada uso debe auditarse.

> La aplicación de RLS requiere que el `rlsPlugin` de Kysera esté activo en la conexión (añádelo a `kysera.plugins`). Los decoradores `@Policy`/`@Filter`/`@Allow`/`@Deny` declaran las reglas; el plugin las hace cumplir.

## Claves de caché con alcance por inquilino {#tenant-scoped-cache-keys}

Los callbacks `keyGenerator`/`tags` de `@Cacheable` reciben los **argumentos del método** (`(...args)`), no un contexto ambiental. Por tanto, el `tenantId` con el que se prefija la clave debe ser accesible desde los argumentos — el contrato más simple es pasarlo explícitamente:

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

Las claves de caché llevan `tenantId` como prefijo; un acierto de caché para el inquilino A **no puede** devolverse al inquilino B. (Si prefieres derivar el inquilino desde el contexto de la solicitud en lugar de un parámetro, léelo desde el `ContextManager` de nexus dentro del cuerpo del método y construye la clave con `keyPrefix` + un manejador de caché por llamada en lugar de `keyGenerator`.)

## Límites de tasa según el nivel del inquilino {#tenant-tier-rate-limits}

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

En tu servicio. `@RateLimit` solo acepta un objeto de opciones; `keyGenerator` recibe los argumentos del método (no un contexto), y `tier` es una cadena con el nombre del nivel. Pasa el inquilino (y su nivel resuelto) como argumentos:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` comprueba primero `this.__rateLimitService__` y recurre al `RateLimitService` ambiental publicado por `TitanRateLimitModule` (inyectar `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` hace explícita la dependencia y es necesario cuando se ejecuta fuera de `TitanRateLimitModule`).

## Notas de conexión entre módulos {#cross-module-wiring-notes}

| Aspecto | Detalle de conexión |
| --- | --- |
| Propagación del contexto | Dos contextos distintos: el `ContextManager` de nexus (configurado en el middleware) alimenta `ResolutionStrategy` + la DI por inquilino; el contexto de autenticación de `@kysera/rls` (configurado mediante `rlsContext.runAsync`) alimenta las reglas `@Filter`/`@Allow` de RLS. Las claves de caché y límite de tasa provienen de los argumentos del método |
| Omisión de RLS | `@BypassRLS` es estructural — cada caso de uso necesita una justificación por escrito; combínalo con un registro de auditoría |
| Prefijo de clave de caché | Incorpora siempre el inquilino en `keyGenerator` (a partir de un argumento del método) — nunca uses un id sin prefijo como clave |
| Base de datos por inquilino (avanzado) | Para aislamiento físico, registra múltiples conexiones con nombre (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + un proveedor contextual elige la adecuada |
| Clave de límite de tasa | La clave con alcance por inquilino evita que un inquilino agote la cuota de otro |
| Claims del JWT | `tenantId` y `tier` deben ser claims firmados en el JWT — no pueden ser proporcionados por el cliente |
| Pureza de la estrategia | Los métodos `applies`/`select` de una `ResolutionStrategy` (y `provide` de un proveedor) deben ser funciones puras del contexto — los efectos secundarios los hacen imposibles de probar y dependientes del orden |

## Lista de verificación para producción {#production-checklist}

- [ ] **El JWT transporta `tenantId` y `tier` como claims firmados** (no proporcionados mediante cabeceras)
- [ ] **Cada repositorio tiene `@Filter` para el alcance de inquilino** O `@BypassRLS` justificado
- [ ] **Cada clave de caché incluye el prefijo del inquilino** — sin excepciones
- [ ] **Las claves de límite de tasa incluyen el prefijo del inquilino** — igual
- [ ] **`STORAGE` (u otros proveedores condicionales por inquilino) resueltos por solicitud** (alcance por solicitud) — un `Singleton` almacenaría en caché la instancia del primer inquilino para todos
- [ ] **Consultas entre inquilinos (flujos de administración) auditadas** — cada llamada a `@BypassRLS` registrada
- [ ] **Las claves de contexto `TENANT_ID` y `USER_TIER` definidas en un único lugar** e importadas en todas partes — los errores tipográficos en las claves rompen silenciosamente el aislamiento
- [ ] **Las pruebas de integración cubren intentos entre inquilinos** — verifica que los intentos de fuga obtengan resultados vacíos, no acceso

## Antipatrones específicos de sistemas multiinquilino {#anti-patterns-specific-to-multi-tenant}

- **Almacenar en caché sin prefijo de inquilino.** Un acierto de caché del inquilino A se devuelve al inquilino B. Es fácil pasarlo por alto en la revisión de código; detéctalo con una regla de lint que exija `keyGenerator` en `@Cacheable`.
- **Proveedores contextuales `Singleton`.** La instancia del primer inquilino queda en caché para siempre. Usa siempre `Scope.Request`.
- **Conexiones de base de datos por inquilino sin límites de pool.** Un pod con 100 inquilinos × un máximo de 20 en el pool = 2_000 conexiones; Postgres rechaza conexiones después de unos pocos cientos.
- **`@BypassRLS` sin registro de auditoría.** Usa un decorador de auditoría por método que registre cada llamada de omisión.
- **`tenantId` proveniente de una cabecera.** Fácil de falsificar. Derívalo siempre de claims firmados del JWT.

## Véase también {#see-also}

- [Pila de servicios de API](./api-service.md) — la base que amplía esta receta
- [DI / Inyección contextual](../di/contextual-injection.md) — el patrón subyacente
- [RLS de `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` para claves por inquilino
- [`titan-ratelimit`](../modules/ratelimit.mdx) — planes por niveles
