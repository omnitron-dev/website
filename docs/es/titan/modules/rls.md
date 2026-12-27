---
id: "es/titan/modules/rls"
slug: "/es/docs/titan/modules/rls"
title: "Guardias de contexto RLS"
description: "Los decoradores de guardia de contexto incluidos, su semántica de omisión y el límite con las políticas de base de datos."
locale: "es"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# Guardias de contexto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` es un punto de entrada público para decoradores de
guardia. A pesar de su ruta, no exporta un `RlsModule` para registrar.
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

| Exportación | Comprobación |
| --- | --- |
| `RequireRlsContext(options?)` | El contexto existe, además de los requisitos seleccionados de usuario, inquilino, rol y permiso |
| `RequireUser()` | El contexto tiene un usuario |
| `RequireTenant()` | El contexto tiene un inquilino |
| `RequireRole(role)` | El contexto tiene un usuario y el rol indicado |
| `RequirePermission(permission)` | El contexto tiene un usuario y el permiso indicado |
| `RequireAdmin()` | El contexto está marcado explícitamente como `auth.isSystem`; una cadena de rol `admin` por sí sola es insuficiente |
| `RlsProtected(message?)` | Hay algún contexto RLS presente |
| `getRlsGuardRequirements(target, key)` | Lee los metadatos de guardia declarados |
| `RlsGuardError` | Error lanzado cuando no se cumple un requisito de guardia |
| `RLS_GUARD_METADATA_KEY` | Clave de metadatos que contiene los requisitos declarados |

`RequireRlsContextOptions` acepta `requireUser`, `requireTenant`,
`roles`, `permissions` y `message`. Dentro de `roles` y `permissions`,
la implementación acepta **cualquier** entrada coincidente. Si se proporcionan ambos grupos,
cada grupo debe superarse. Un contexto de confianza con `auth.isSystem`
**omite estas comprobaciones**.

El envoltorio es asíncrono. Espere la resolución de los métodos protegidos y pruebe tanto las llamadas
aceptadas como las rechazadas.

## Tres límites separados {#three-separate-boundaries}

1. La [autenticación RPC](../netron/authentication.md) establece la identidad.
2. Un guardia de contexto controla si un método puede ejecutarse en ese contexto.
3. El [RLS de base de datos](./database.mdx) restringe las filas leídas o escritas.

Un decorador por sí solo no instala políticas de filas en la base de datos, no inicia una
transacción ni propaga la identidad a través de una llamada remota. Pruebe el aislamiento
de inquilinos en el límite del repositorio, incluyendo la ausencia de contexto y una
solicitud entre inquilinos.

El [puente RLS](../../auth/rls-bridge.md) más amplio es una propuesta de diseño
para composición. Sus extensiones de versión de permisos y seguimiento de actividad
son independientes de estos guardias incluidos.
