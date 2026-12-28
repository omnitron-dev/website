---
sidebar_position: 3
id: "es/auth/abac-conditions"
slug: "/es/docs/auth/abac-conditions"
title: "Condiciones ABAC"
description: "Evalúa políticas de acceso contextuales (ventanas de tiempo, reglas de IP, límites de tasa, indicadores de funcionalidad y predicados personalizados) con PolicyEngine y @Auth."
locale: "es"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Condiciones ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` y `@Auth({ policies })`
se implementan y aplican en `@omnitron-dev/titan/netron/auth`. Cuando una verificación de rol
+ permiso no es suficiente —cuando el acceso también depende de **cuándo**,
**dónde** o **qué tan recientemente se autenticó** quien realiza la llamada—, registra una
política ABAC integrada o personalizada en el `PolicyEngine`.

Una `PolicyDefinition` es una función con nombre, asíncrona y libre de
efectos secundarios que recibe el `ExecutionContext` de la solicitud y devuelve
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
| `requireAuth()`                                   | Rechaza llamadas anónimas                                      |
| `requireRole(role)`                               | Requiere un único rol                                          |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina múltiples roles                                        |
| `requirePermission(perm)`                         | Requiere un único permiso (compatible con comodines)           |
| `requireAnyPermission([…])`                       | Cualquiera de los indicados                                    |
| `requirePermissionPattern(pattern)`               | Compara los permisos del llamador con un patrón glob o regex   |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | Ventana horaria del día (`cacheable: false`)                   |
| `requireBusinessHours(config)`                    | Ventana de días y horas laborables (`cacheable: false`)        |
| `requireIP([…])` / `blockIP([…])`                 | Listas de IPs permitidas (`ip:whitelist:...`) / bloqueadas (`ip:blacklist:...`) |
| `requireIPRange(cidr)`                            | Permite llamadores dentro de un bloque CIDR                    |
| `requireAttribute(path, value)`                   | Coincidencia de ruta con puntos arbitraria contra el `ExecutionContext` (p. ej., `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Alcance (scope) OAuth2/OIDC                                    |
| `rateLimit(maxRequests, windowMs)`                | Límite de tasa en memoria por llamador (`cacheable: false`)    |
| `requireRateLimit(logger, config)`                | Límite de tasa configurable respaldado por logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariante multi-inquilino: tenant del actor === tenant del recurso |
| `requireEnvironment(env)`                         | Solo permite el acceso en un entorno de despliegue específico  |
| `requireFeatureFlag(flag, enabled?)`              | Restringe detrás de un indicador de funcionalidad (`feature:<flag>:<enabled>`) |

## Políticas personalizadas {#custom-policies}

Una política personalizada es un objeto plano: regístrala en el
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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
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

> **Establece `cacheable: false` en políticas personalizadas sensibles al tiempo y a la tasa.**
> `PolicyEngine` almacena en caché las decisiones de política durante 60 segundos de forma predeterminada, a menos que
> `policy.cacheable === false`. Las fábricas integradas de ventana temporal y límite de tasa
> establecen `cacheable: false` automáticamente; omitirlo en una política personalizada de MFA escalonada o
> con límite temporal permitiría que una verificación expirada siguiera aprobándose hasta por 60 s.

El motor aplica cortocircuito en la primera rama decisiva: AND
falla en cuanto una hoja deniega, y OR tiene éxito en cuanto una
permite.

## Semántica de fallos {#failure-semantics}

`PolicyDecision.reason` se registra en el registro de auditoría junto con
la decisión `false` para que el operador vea qué puerta denegó el acceso y
por qué. Muestra el motivo a los administradores mediante la misma interfaz del registro de auditoría
(consulta [Registro de auditoría](./audit-trail.md)); nunca lo devuelvas en la respuesta
al llamador, ya que supone una fuga de información.

## Configuración por llamada {#per-call-configuration}

Algunas de las políticas integradas aceptan parámetros específicos de la restricción.
`@Auth({ policies })` resuelve **cadenas con nombres de política** contra el
registro de `PolicyEngine` —no acepta objetos de política en línea—,
por lo que debes registrar la fábrica parametrizada una vez al inicio
y luego referenciarla por el nombre que genera la fábrica:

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

- [Permisos](./permissions.md) — la restricción más sencilla basada solo en
  permisos que cubre aproximadamente el 80 % de los casos.
- [Anulaciones por usuario](./overrides.md) — concesiones aditivas sobre
  los permisos derivados de roles.
- [Registro de auditoría](./audit-trail.md) — cada decisión de política se
  registra en la auditoría con el motivo de denegación.
