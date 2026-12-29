---
sidebar_position: 3
id: "es/auth/abac-conditions"
slug: "/es/docs/auth/abac-conditions"
title: "Condiciones ABAC"
description: "Evalúa políticas de acceso contextuales (ventanas horarias, reglas de IP, límites de tasa, feature flags y predicados personalizados) con PolicyEngine y @Auth."
locale: "es"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# Condiciones ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` y `@Auth({ policies })`
se implementan y aplican en `@omnitron-dev/titan/netron/auth`. Cuando una comprobación de rol
+ permiso no es suficiente —cuando el acceso también depende de **cuándo**,
**dónde** o **qué tan recientemente se autenticó** el invocador—, registra una
política ABAC integrada o personalizada en el `PolicyEngine`.

Una `PolicyDefinition` es una función asíncrona, con nombre y sin efectos secundarios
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

`BuiltInPolicies` incluye las formas más comunes:

| Fábrica                                          | Nombre de política generado / propósito                        |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rechazar invocadores anónimos                                  |
| `requireRole(role)`                               | Se requiere un único rol                                       |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combinar múltiples roles                                       |
| `requirePermission(perm)`                         | Se requiere un único permiso (con soporte para comodines)      |
| `requireAnyPermission([…])`                       | Cualquiera de los permisos                                     |
| `requirePermissionPattern(pattern)`               | Comparar los permisos del invocador con un patrón glob/regex   |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Ventana de hora del día (`cacheable: false`)                   |
| `requireBusinessHours(config)`                    | Ventana de días y horas hábiles (`cacheable: false`)           |
| `requireIP([…])` / `blockIP([…])`                 | Listas de IP permitidas (`ip:whitelist:...`) / bloqueadas (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Permitir invocadores dentro de un bloque CIDR                  |
| `requireAttribute(path, value)`                   | Coincidencia arbitraria por ruta con puntos en `ExecutionContext` (p. ej., `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Alcance (scope) de OAuth2/OIDC                                 |
| `rateLimit(maxRequests, windowMs)`                | Límite de tasa en memoria por invocador (`cacheable: false`)   |
| `requireRateLimit(logger, config)`                | Límite de tasa configurable respaldado por logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariante multi-inquilino: tenant del actor === tenant del recurso |
| `requireEnvironment(env)`                         | Permitir únicamente en un entorno de despliegue específico     |
| `requireFeatureFlag(flag, enabled?)`              | Restringir detrás de un feature flag (`feature:<flag>:<enabled>`) |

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

class Transfers {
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

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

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

> **Establece `cacheable: false` en políticas personalizadas sensibles al tiempo y a la tasa de solicitudes.**
> `PolicyEngine` almacena en caché las decisiones de políticas durante 60 segundos por defecto, a menos que
> `policy.cacheable === false`. Las fábricas integradas de ventanas horarias y límites de tasa
> establecen `cacheable: false` automáticamente; omitirlo en una política personalizada de MFA adicional o
> sujeta a tiempo permitiría que una verificación expirada siga aprobándose hasta por 60 s.

El motor hace cortocircuito en la primera rama decisiva: AND
falla tan pronto como una hoja deniega, y OR tiene éxito tan pronto como una
permite el acceso.

## Semántica de fallos {#failure-semantics}

`enforceMethodAuthorization` construye un `TitanError` (`ErrorCode.FORBIDDEN`)
cuyo `message` es `PolicyDecision.reason || 'Access denied by policy'`, y
el transporte HTTP serializa ese mensaje directamente en la respuesta JSON HTTP `403`.
Mantén `PolicyDecision.reason` genérico y seguro para los invocadores: nunca incluyas
diagnósticos internos, marcas de tiempo, umbrales secretos ni el estado de la cuenta en
`reason`. Coloca los detalles exclusivos para operadores en `PolicyDecision.metadata` y en tu
registro de auditoría (consulta [Registro de auditoría](./audit-trail.md)).

## Configuración por llamada {#per-call-configuration}

Algunas de las políticas integradas reciben parámetros específicos para el control de acceso.
`@Auth({ policies })` resuelve **cadenas de nombres de políticas** contra el
registro de `PolicyEngine` —no acepta objetos de política en línea—,
así que registra la fábrica parametrizada una sola vez en el arranque y
luego referénciala mediante el nombre que genera la fábrica:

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
registrada y la referencia en `@Auth` se mantienen sincronizadas.

## Véase también {#see-also}

- [Permisos](./permissions.md) — el control más sencillo basado solo en permisos
  que cubre aproximadamente el 80 % de los casos.
- [Anulaciones por usuario](./overrides.md) — concesiones adicionales sobre
  los permisos derivados de roles.
- [Registro de auditoría](./audit-trail.md) — cada decisión de política se
  registra en la auditoría junto con el motivo de denegación.
