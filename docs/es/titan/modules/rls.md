---
id: "es/titan/modules/rls"
slug: "/es/docs/titan/modules/rls"
title: "Guardias de contexto RLS"
description: "Los decoradores de guardia de contexto incluidos, su semántica de omisión y el límite con las políticas de base de datos."
locale: "es"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Guardias de contexto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` es un punto de entrada público para decoradores
de guardia. A pesar de su ruta, no exporta un `RlsModule` para registrar.
Los decoradores leen directamente el contexto actual de `@kysera/rls`.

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

Establezca un contexto de confianza antes de invocar el método. Un contexto suministrado
a partir de datos de solicitud no verificados no constituye un límite de autorización.

## Guardias y comportamiento {#guards-and-behaviour}

| Exportación | Verificación |
| --- | --- |
| `RequireRlsContext(options?)` | El contexto existe, además de los requisitos seleccionados de usuario, inquilino, rol y permiso |
| `RequireUser()` | El contexto tiene un usuario |
| `RequireTenant()` | El contexto tiene un inquilino |
| `RequireRole(role)` | El contexto tiene un usuario y el rol indicado |
| `RequirePermission(permission)` | El contexto tiene un usuario y el permiso indicado |
| `RequireAdmin()` | El contexto está marcado explícitamente con `auth.isSystem`; una cadena de rol `admin` por sí sola no es suficiente |
| `RlsProtected(message?)` | Hay algún contexto RLS presente |
| `getRlsGuardRequirements(target, key)` | Lee los metadatos de guardia declarados |
| `RlsGuardError` | Error lanzado cuando no se cumple un requisito del guardia |
| `RLS_GUARD_METADATA_KEY` | Clave de metadatos que contiene los requisitos declarados |

`RequireRlsContextOptions` acepta `requireUser`, `requireTenant`,
`roles`, `permissions` y `message`. Dentro de `roles` y `permissions`,
la implementación acepta **cualquier** entrada coincidente. Si se proporcionan ambos grupos,
es necesario que cada grupo supere la comprobación. Un contexto de confianza con `auth.isSystem`
**omite estas comprobaciones**.

El envoltorio es asíncrono. Espere a que se completen los métodos protegidos y pruebe tanto las llamadas aceptadas
como las rechazadas.

## Puente entre la autenticación de Netron y el contexto RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (y `@omnitron-dev/titan-database/rls`)
exporta las funciones auxiliares en tiempo de ejecución que mapean un `AuthContext` autenticado de Netron a
un ámbito de ejecución de `@kysera/rls`:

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

Use `mapAuthToRLSContext(auth, options?)` cuando necesite directamente el objeto `RLSContext`
mapeado, y restrinja `withSystemRLSContext` a tareas internas auditadas.

## Tres límites independientes {#three-separate-boundaries}

1. La [autenticación RPC](../netron/authentication.md) establece la identidad.
2. Un guardia de contexto controla si un método puede ejecutarse en ese contexto.
3. El [RLS de base de datos](./database.mdx) restringe las filas leídas o escritas.

Un decorador por sí solo no instala políticas de fila en la base de datos, no inicia una
transacción ni propaga la identidad a través de una llamada remota. Pruebe el aislamiento
de inquilinos en el límite del repositorio, incluyendo la ausencia de contexto y una
solicitud entre inquilinos.

El [puente RLS](../../auth/rls-bridge.md) más amplio es una propuesta de diseño
para la composición. Sus extensiones de versión de permisos y seguimiento de actividad
son independientes de estos guardias incluidos.
