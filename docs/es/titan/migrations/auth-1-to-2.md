---
sidebar_position: 50
id: "es/titan/migrations/auth-1-to-2"
slug: "/es/docs/titan/migrations/auth-1-to-2"
title: "Migración de Auth v1 → v2"
description: "Propuesta de diseño para migrar una aplicación al modelo de autorización planificado."
locale: "es"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migración: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC de diseño"}
Este plan de migración acompaña a la pila de autorización planificada que se documenta en [Autenticación y autorización](../../auth/index.md). El motor de permisos unificado, el claim `pv` y el puente RLS representan arquitecturas objetivo, no cambios que la compilación actual de Omnitron haya desplegado todavía. Considere los pasos siguientes como el contrato de actualización que entregaría a un equipo de plataforma que adopte dicha pila.
:::

La superficie de Auth incorporó un motor de permisos unificado, fachadas de decoradores, anulaciones por usuario, propagación en vivo de `permVer` y una estratificación más estricta de RLS. La estructura del JWT en tránsito sumó un nuevo claim (`pv`); todo lo demás mantiene compatibilidad hacia atrás o puede migrarse mediante codemod.

Esta página enumera los cambios en los puntos de llamada para una aplicación existente que se actualiza desde la superficie previa a la unificación.

## En resumen {#tldr}

| Antes                                                           | Después                                                                            |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Método de servicio `this.requirePermission(actor, orgId, 'shops.create')` | (gradualmente) `@RequireOrgPermission('org.shops.create')` en el RPC; mantener la guarda en la capa de servicio como defensa en profundidad |
| Frontend `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| `ADMIN_ROLES = ['admin','superadmin']` en línea en tres archivos | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## Cadenas de permisos {#permission-strings}

Las claves de permisos no cambiaron. El conjunto CRECIÓ (nuevas entradas:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate` y todo el registro `org.*`); las claves
anteriores siguen funcionando. El evaluador de coincidencias ahora es
coherente en todos los ámbitos: los comodines (`admin.*`) y las
concesiones jerárquicas por prefijo (`admin.users` concede
`admin.users.ban`) funcionan de forma idéntica en plataforma y en
organización.

## Fachadas de decoradores {#decorator-façades}

Los decoradores `@RequirePlatformPermission` y `@RequireOrgPermission`
se compilan a:

| Decorador                                     | Subyacente                                                   |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Compuesto OR (plataforma \|\| organización)                  |

La migración es mecánica. El codemod preconstruido (en
`scripts/migrate-auth-decorators.mjs`) gestiona ambas formas; o
simplemente busque `@Public({ auth: { ` con grep y reescriba
manualmente, ya que la variante de plataforma es con diferencia la más
común.

## Claim JWT `permVer` {#permver-jwt-claim}

El token de acceso incorporó un nuevo claim:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Los verificadores que **no** comprueban `pv` siguen funcionando; el
campo se ignora. Los verificadores que consumen
`createRlsInvocationWrapper` desde `@yourorg/auth-utils` obtienen la
aplicación de `pv` de serie en cuanto pasan un cliente `permVerRedis`.

Un manejador en el lado del cliente debe tratar
`PERMISSION_VERSION_STALE` (401) de la misma manera que `TOKEN_EXPIRED`:
activar el flujo de renovación y reintentar la llamada. La implementación
canónica añade tres líneas a la lógica existente de renovación ante 401
en su envoltorio RPC de Netron.

## Anulaciones de permisos por usuario {#per-user-permission-overrides}

Superficie nueva; las aplicaciones existentes no tienen que realizar
ninguna migración: adoptar las anulaciones es puramente aditivo. Las
piezas relevantes son:

- Base de datos: `users.customPermissions: jsonb` (migración 045).
- Servicio: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  en `UsersService`, protegidos por `admin.users.permissions`.
- Estructura idéntica con ámbito de organización en `employees.customPermissions`
  mediante `EmployeePermissionService`.

Consulte [Anulaciones por usuario](../../auth/overrides.md) para conocer
el funcionamiento en tiempo de ejecución.

## División del complemento RLS {#rls-plugin-split}

El único `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` previo a la corrección se sustituye por dos
instancias de complemento:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Si su aplicación cuenta con workers en segundo plano o scripts que
consultan tablas STRICT (`audit_logs`, `platform_roles`, `users`,
`user_sessions`, `organization_roles`) sin un contexto autenticado,
DEBEN entrar en un contexto de rol `'system'`; la omisión silenciosa
anterior por ausencia de contexto ya no existe.

Consulte [Puente RLS](../../auth/rls-bridge.md) para ver el contrato del
puente y la vía de escape `'system'`.

## Frontend {#frontend}

Las guardas de presentación se dividen en dos primitivas:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

La guarda de la sección `/admin` fue la migración de mayor impacto:
anteriormente utilizaba un conjunto fijo de roles
`['admin','superadmin']` que dejaba fuera a `moderator` y `security`;
ahora, `PermissionGuard` con el criterio `any-of` de permisos
administrativos comunes abre la sección a cualquier nivel que posea al
menos una capacidad administrativa.

## DTOs: campos de actor eliminados {#dtos--removed-actor-fields}

Se eliminó el campo `adminId: string` de todos los DTO de RPC `admin*`.
Lo mismo aplica a `viewerId` en `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing`. El servidor obtiene el actor a partir
del JWT verificado mediante `actorId()`: ya no existe forma de que un
cliente afirme estar actuando como otro administrador.

Si su cliente enviaba estos campos, los nuevos DTO los rechazarán en la
frontera de zod; simplemente elimine el campo de la llamada.

## Comprobación rápida de estado {#quick-sanity-check}

Tras la actualización, todo backend debe:

1. Arrancar a través de omnitron sin errores.
2. Devolver `HTTP 200` en `/health`.
3. Registrar una entrada en la PRIMERA llamada autenticada que no
   muestre nada (camino feliz) O `auth.session.fail_open` si Redis no
   está accesible (la etiqueta de telemetría MED-2).

Un `PERMISSION_VERSION_STALE` (401) en el instante en que cambia un rol
es el nuevo comportamiento normal: el flujo de renovación de tokens del
cliente lo gestiona de forma transparente.
