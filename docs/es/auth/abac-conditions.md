---
sidebar_position: 3
id: "es/auth/abac-conditions"
slug: "/es/docs/auth/abac-conditions"
title: "Condiciones ABAC"
description: "Propuesta de diseño para evaluar reglas de acceso contextuales como franjas horarias, condiciones de red y autenticación reciente."
locale: "es"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Condiciones ABAC {#abac-conditions}

:::caution{title="RFC de diseño"}
Las condiciones ABAC (controles por hora del día, IP y MFA reciente) forman parte de la pila de autorización planificada. La versión actual de Omnitron no evalúa predicados sobre atributos de la solicitud; las estructuras de políticas que se muestran a continuación representan el diseño objetivo.
:::

Cuando una comprobación de rol y permiso no es suficiente —cuando el acceso también depende de **cuándo**, **dónde** o **qué tan recientemente se haya autenticado** el solicitante—, escriba una política ABAC.

Una `PolicyDefinition` es una función con nombre, asíncrona y sin efectos secundarios que recibe el `ExecutionContext` de la solicitud y devuelve un `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Políticas integradas {#built-in-policies}

`BuiltInPolicies` incluye las estructuras más comunes:

| Fábrica                                          | Propósito                                                                                          |
|--------------------------------------------------|----------------------------------------------------------------------------------------------------|
| `requireAuth()`                                  | Rechazar solicitantes anónimos                                                                     |
| `requireRole(role)`                              | Requiere un único rol                                                                              |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combinar múltiples roles                                                                           |
| `requirePermission(perm)`                        | Requiere un único permiso (compatible con comodines)                                               |
| `requireAnyPermission([…])`                      | Cualquiera de los permisos                                                                         |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                                                                   |
| `requireTimeWindow(start, end, tz?)`             | Franja horaria del día                                                                             |
| `requireIP([…])` / `blockIP([…])`                | Listas de IP permitidas / bloqueadas                                                               |
| `requireAttribute(path, value)`                  | Coincidencia arbitraria por ruta con puntos sobre el `ExecutionContext` (p. ej., `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Alcance (scope) de OAuth2/OIDC                                                                     |
| `rateLimit(maxRequests, windowMs)`               | Límite de tasa por solicitante (la política deniega cuando se supera el límite)                      |
| `requireTenantIsolation()`                       | Invariante multi-inquilino: inquilino del actor === inquilino del recurso                          |
| `requireEnvironment(env)`                        | Permitir solo en un entorno de despliegue específico                                               |
| `requireFeatureFlag(flag, enabled?)`             | Controlar el acceso mediante una feature flag                                                      |

## Políticas personalizadas {#custom-policies}

Una política personalizada es un objeto plano; regístrala en el PolicyEngine y referénciala por su nombre desde `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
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

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

El motor aplica evaluación en cortocircuito en la primera rama decisiva: AND falla en cuanto una hoja deniega y OR tiene éxito en cuanto una permite.

## Semántica de fallos {#failure-semantics}

`PolicyDecision.reason` se registra en el log de auditoría junto con la decisión `false` para que el operador vea qué control denegó el acceso y por qué. Muestra el motivo a los administradores mediante la misma interfaz del log de auditoría (consulta [Registro de auditoría](./audit-trail.md)); nunca lo devuelvas al solicitante, ya que supone una fuga de información.

## Configuración por llamada {#per-call-configuration}

Algunas políticas integradas aceptan parámetros específicos del control. `@Auth({ policies })` resuelve **cadenas con nombres de políticas** contra el registro de `PolicyEngine` —no acepta objetos de política en línea—, por lo que debes registrar la fábrica parametrizada una vez durante el arranque y luego referenciarla por el nombre que genera la fábrica:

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

Cada fábrica deriva su `name` de forma determinista a partir de sus argumentos (consulta el código fuente de `BuiltInPolicies`), de modo que la instancia registrada y la referencia en `@Auth` permanecen sincronizadas.

## Véase también {#see-also}

- [Permisos](./permissions.md) — el control más simple basado únicamente en permisos que cubre ~80 % de los casos.
- [Excepciones por usuario](./overrides.md) — concesiones aditivas sobre los permisos derivados de roles.
- [Registro de auditoría](./audit-trail.md) — cada decisión de política se registra en la auditoría junto con el motivo de denegación.
