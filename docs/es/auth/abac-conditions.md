---
sidebar_position: 3
id: "es/auth/abac-conditions"
slug: "/es/docs/auth/abac-conditions"
title: "Condiciones ABAC"
description: "Evalúa políticas de acceso contextuales (ventanas de tiempo, reglas de IP, límites de tasa, banderas de funcionalidad y predicados personalizados) con PolicyEngine y @Auth."
locale: "es"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Condiciones ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` y `BuiltInPolicies` están implementados en
`@omnitron-dev/titan/netron/auth`, mientras que los decoradores `@Auth`, `@Public` y `@Service`
provienen de `@omnitron-dev/titan/decorators`. Cuando una verificación de rol
+ permiso no es suficiente —cuando el acceso también depende de **cuándo**,
**dónde** o **qué tan recientemente se autenticó** el invocador—, registra una
política ABAC integrada o personalizada en `PolicyEngine`.

Una `PolicyDefinition` es una función con nombre, asíncrona y libre de efectos secundarios
que recibe el `ExecutionContext` de la solicitud y devuelve
una `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Políticas integradas {#built-in-policies}

`BuiltInPolicies` incluye las formas habituales:

| Fábrica                                          | Nombre de política generado / propósito                        |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rechaza invocadores anónimos                                   |
| `requireRole(role)`                               | Se requiere un único rol                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina múltiples roles                                        |
| `requirePermission(perm)`                         | Se requiere un único permiso (compatible con comodines)        |
| `requireAnyPermission([…])`                       | Cualquiera de los permisos                                     |
| `requirePermissionPattern(pattern)`               | Compara los permisos del invocador contra comodines de segmento `*` delimitados por dos puntos (`[^:]*`, máx. 5 comodines; metacaracteres de expresión regular escapados) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (solo con `ExecutionContext` manual mediante `policyEngine.evaluate()`; Netron RPC no rellena `context.resource`) |
| `requireTimeWindow(start, end, tz?)`              | Ventana horaria del día (`cacheable: false`)                   |
| `requireBusinessHours(config)`                    | Ventana de días y horas hábiles (`cacheable: false`)           |
| `requireIP([…])` / `blockIP([…])`                 | Listas de IP permitidas (`ip:whitelist:...`) / bloqueadas (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Permite invocadores dentro de un bloque CIDR                   |
| `requireAttribute(path, value)`                   | Coincidencia arbitraria por ruta con puntos contra `ExecutionContext` (p. ej., `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Alcance OAuth2/OIDC                                            |
| `rateLimit(maxRequests, windowMs)`                | Límite de tasa en memoria por invocador (`cacheable: false`)   |
| `requireRateLimit(logger, config)`                | Límite de tasa configurable respaldado por logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariante multiinquilino: tenant del actor === tenant del recurso (solo con `ExecutionContext` manual mediante `policyEngine.evaluate()`; Netron RPC no rellena `context.resource`) |
| `requireEnvironment(env)`                         | Solo permite en un entorno de despliegue específico (solo con `ExecutionContext` manual mediante `policyEngine.evaluate()`; Netron RPC no rellena `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`              | Restringe el acceso tras una bandera de funcionalidad (`feature:<flag>:<enabled>`) |

## Políticas personalizadas {#custom-policies}

Una política personalizada es un objeto plano: regístrala en
PolicyEngine y referénciala por su nombre desde `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Composición {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Establece `cacheable: false` en políticas personalizadas sensibles al tiempo y a la tasa.**
> `PolicyEngine` almacena en caché las decisiones de políticas durante 60 segundos por defecto a menos que
> `policy.cacheable === false`. Las fábricas integradas de ventana horaria y límite de tasa
> establecen `cacheable: false` automáticamente; omitirlo en una política personalizada de MFA escalonada o
> limitada en el tiempo permitiría que una verificación expirada siga aprobándose durante hasta 60 s.

`or` / `evaluateAny` realiza cortocircuito secuencialmente en cuanto una rama permite el acceso;
`and` / `evaluateAll` ejecuta todas las ramas de forma concurrente mediante `Promise.all` (**no**
realiza cortocircuito).

## Semántica de fallos {#failure-semantics}

`enforceMethodAuthorization` construye un `TitanError` (`ErrorCode.FORBIDDEN`)
cuyo `message` es `PolicyDecision.reason || 'Access denied by policy'`, y
el transporte HTTP serializa ese mensaje directamente en la respuesta JSON HTTP `403`.
Mantén `PolicyDecision.reason` genérico y seguro para los invocadores: nunca incluyas
diagnósticos internos, marcas de tiempo, umbrales secretos ni estado de la cuenta en
`reason`. Coloca los detalles exclusivos para operadores en `PolicyDecision.metadata` y en tu
registro de auditoría (consulta [Registro de auditoría](./audit-trail.md)).

## Configuración por llamada {#per-call-configuration}

Algunas de las políticas integradas aceptan parámetros específicos de la restricción.
`@Auth({ policies })` resuelve **cadenas con nombres de políticas** contra el
registro de `PolicyEngine` —no acepta objetos de política en línea—,
así que registra la fábrica parametrizada una sola vez en el arranque y
luego referénciala por el nombre que la fábrica genera:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Cada fábrica deriva su `name` de forma determinista a partir de sus
argumentos (consulta el código fuente de `BuiltInPolicies`), de modo que la instancia
registrada y la referencia en `@Auth` permanecen sincronizadas.

## Véase también {#see-also}

- [Permisos](./permissions.md): la restricción más sencilla basada solo en permisos
  que cubre ~80 % de los casos.
- [Anulaciones por usuario](./overrides.md): concesiones aditivas sobre
  los permisos derivados del rol.
- [Registro de auditoría](./audit-trail.md): las decisiones de políticas se
  registran para auditoría mediante `auditLogger.logAuth(...)` (incluido el motivo de
  denegación) cuando se proporciona una instancia de `AuditLogger` a
  `PolicyEngine`.
