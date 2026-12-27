---
sidebar_position: 2
id: "es/auth/overrides"
slug: "/es/docs/auth/overrides"
title: "Anulaciones por usuario"
description: "Propuesta de diseño para conceder o denegar un permiso individual junto con los valores predeterminados del rol."
locale: "es"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Anulaciones por usuario {#per-user-overrides}

:::caution{title="RFC de diseño"}
Las anulaciones de permisos por usuario sobre los valores predeterminados del rol forman parte de la pila de autorización planificada. Actualmente, Omnitron almacena únicamente `(user, role)`; la tabla de anulaciones y las reglas de fusión siguientes corresponden al diseño objetivo.
:::

El **conjunto de permisos efectivos** de un usuario es la unión de:

1. Los permisos predeterminados de cada rol que posee, Y
2. Cualquier **permiso personalizado** concedido directamente al usuario.

La capa de anulaciones es estrictamente aditiva: las anulaciones solo pueden
AÑADIR; para eliminar un permiso derivado de un rol, cambie el rol del
usuario en lugar de negar una entrada individual. Esto mantiene la ruta de
«resolución» como una única unión de conjuntos sin semántica de sustracción
inesperada.

## Por qué existen las anulaciones {#why-overrides-exist}

Sin anulaciones, la única forma de conceder a un moderador una
única capacidad adicional —por ejemplo, `admin.security.alerts`— sería
ascenderlo al nivel `security`, que conlleva todo el paquete
`admin.security.*`. Las anulaciones expresan la intención más específica
sin efectos secundarios.

## Dos ámbitos, forma idéntica {#two-scopes-identical-shape}

| Ámbito       | Columna de almacenamiento                   | Servicio                                 |
|--------------|---------------------------------------------|------------------------------------------|
| Plataforma   | `users.customPermissions: string[]`         | `UserPermissionService`                  |
| Organización | `employees.customPermissions: string[]`     | `EmployeePermissionService`              |

Cada servicio expone las mismas tres operaciones:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Cada mutación realiza tres cosas de forma atómica:

1. **Validar** la clave de permiso frente al registro canónico
   (`isValidPlatformPermission` /
   `isValidOrgPermission`). Se rechazan los errores tipográficos.
2. **Escribir una fila en el registro de auditoría** (`actorType: 'admin'`,
   `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Incrementar la versión de permisos del destinatario** para que cada
   token de acceso activo que posea quede obsoleto en la siguiente solicitud
   y el flujo de actualización emita un nuevo token con el conjunto actualizado.

## Resolución {#resolution}

`auth.service.signin` / `refresh` lee tanto el conjunto derivado del rol
como las anulaciones y graba la unión en el JWT:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

La misma forma se aplica en el ámbito de organización mediante
`DynamicPolicyService.loadPermissions`.

## Propagación en vivo {#live-propagation}

Una concesión o revocación dispara `AuthService.bumpPermissionVersion(userId)`,
que incrementa el contador `omni:perm-v:{userId}` en Redis.
En cada llamada autenticada, el envoltorio de invocación
([Puente RLS → aplicación de permVer](./rls-bridge.md)) compara
el claim `pv` del JWT con el contador en vivo:

- Igual → la solicitud continúa.
- Instantánea del token anterior → `PERMISSION_VERSION_STALE` (401).
  El flujo de token de actualización del cliente emite un nuevo JWT con el
  conjunto actualizado; la solicitud original se reintenta automáticamente.
  Sin volver a iniciar sesión.

La ventana de propagación está acotada a un viaje de ida y vuelta RPC.

## Superficie RPC de administración {#admin-rpc-surface}

Los endpoints del lado de la plataforma residen en `UsersService` y están
protegidos por `admin.users.permissions` (declarado como `critical` en el
registro: un rol `admin` genérico NO lo obtiene de forma predeterminada;
el operador lo concede explícitamente):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Los endpoints del lado de la organización residen en `Organizations` y utilizan
el mismo permiso `org.roles.assign` que emplea la asignación de roles
(las anulaciones por empleado tienen la misma superficie de autoridad que
la asignación de roles dentro de una organización):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Véase también {#see-also}

- [Permisos](./permissions.md) — registro, gramática, comparador.
- [Puente RLS](./rls-bridge.md) — contador permVer + envoltorio de
  invocación.
- [Registro de auditoría](./audit-trail.md) — qué escribe cada mutación.
