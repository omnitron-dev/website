---
id: "es/titan/modules/rls"
slug: "/es/docs/titan/modules/rls"
title: "Guardias de contexto RLS"
description: "Los decoradores de guardia de contexto incluidos, su semántica de omisión y el límite con las políticas de base de datos."
locale: "es"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# Guardias de contexto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` es un punto de entrada público para los
decoradores de guardia. A pesar de su ruta, no exporta un `RlsModule` para
registrar. Los decoradores leen directamente el contexto actual de `@kysera/rls`.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Establece un contexto de confianza antes de invocar el método. Un contexto
proporcionado a partir de datos de solicitud no verificados no constituye un
límite de autorización.

## Guardias y comportamiento {#guards-and-behaviour}

| Exportación | Comprobación |
| --- | --- |
| `RequireRlsContext(options?)` | El contexto existe, además de los requisitos seleccionados de usuario, inquilino, rol y permiso |
| `RequireUser()` | El contexto tiene un usuario |
| `RequireTenant()` | El contexto tiene un inquilino |
| `RequireRole(role)` | El contexto tiene un usuario y el rol especificado |
| `RequirePermission(permission)` | El contexto tiene un usuario y el permiso especificado |
| `RequireAdmin()` | El contexto está marcado explícitamente con `auth.isSystem`; una cadena de rol `admin` por sí sola no es suficiente |
| `RlsProtected(message?)` | Hay algún contexto RLS presente |
| `getRlsGuardRequirements(target, key)` | Lee los metadatos de guardia declarados |
| `RlsGuardError` | Error lanzado cuando no se cumple un requisito de guardia |
| `RLS_GUARD_METADATA_KEY` | Clave de metadatos que contiene los requisitos declarados |

`RequireRlsContextOptions` acepta `requireUser`, `requireTenant`,
`roles`, `permissions` y `message`. Dentro de `roles` y `permissions`,
la implementación acepta **cualquier** entrada coincidente. Si se proporcionan
ambos grupos, se requiere que cada grupo pase la comprobación. Un contexto de
confianza con `auth.isSystem` **omite estas comprobaciones**.

El envoltorio es asíncrono. Espera la resolución de los métodos protegidos por
guardia y prueba tanto las llamadas aceptadas como las rechazadas.

## Puente entre la autenticación de Netron y el contexto RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` exporta los auxiliares en tiempo de ejecución
que asignan un `AuthContext` autenticado de Netron a un ámbito de ejecución de
`@kysera/rls` (`@omnitron-dev/titan-database/rls` también reexporta
`mapAuthToRLSContext`, `withAuthRLSContext`, `withSystemRLSContext` y
`RlsGuardError`, mientras que `getCurrentRLSAuthContext` y `type AuthContext`
se exportan únicamente desde `@omnitron-dev/titan/netron/auth`):

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Usa `mapAuthToRLSContext(auth, options?)` cuando necesites directamente el
objeto `RLSContext` asignado y restringe `withSystemRLSContext` a trabajos
internos auditados.

## Tres límites separados {#three-separate-boundaries}

1. [La autenticación RPC](../netron/authentication.md) establece la identidad.
2. Un guardia de contexto controla si un método puede ejecutarse en ese contexto.
3. [RLS de base de datos](./database.mdx) restringe las filas leídas o escritas.

Un decorador por sí solo no instala políticas de fila en la base de datos, no
inicia una transacción ni propaga la identidad a través de una llamada remota.
Prueba el aislamiento entre inquilinos en el límite del repositorio, incluyendo
la ausencia de contexto y una solicitud entre distintos inquilinos.

El [puente RLS](../../auth/rls-bridge.md) más amplio es una propuesta de diseño
para la composición. Sus extensiones de versión de permisos y seguimiento de
actividad son independientes de estos guardias incluidos.
