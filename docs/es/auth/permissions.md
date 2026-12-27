---
sidebar_position: 1
id: "es/auth/permissions"
slug: "/es/docs/auth/permissions"
title: "Permisos"
description: "Comprueba cómo coinciden los patrones de permisos en el núcleo compartido de acceso y dónde debe aplicar el resultado una aplicación."
locale: "es"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Permisos {#permissions}

La coincidencia de permisos se implementa en [el núcleo compartido de acceso](./access-policy.md).
`@Auth({ permissions })` de Netron utiliza coincidencia **explícita**. Las políticas de aplicación
pueden elegir la coincidencia **jerárquica**, el valor predeterminado de `access/permissions`.
Los ejemplos de esta página describen puertas de transporte y catálogos de aplicación;
los roles de operador del supervisor siguen siendo una política independiente.

## Gramática {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Ejemplos                                  | Notas                                         |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Dominio de nivel superior                     |
| `resource`  | `users`, `shops`, `employees`             | Entidad dentro del ámbito                     |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbo sobre el recurso                        |
| `sub`       | `own`, `assigned`                         | Refinamiento opcional (p. ej., `posts.edit.own`) |

Claves de ejemplo para un registro propiedad de la aplicación:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Comodines {#wildcards}

Conceder un comodín autoriza cada clave que coincida con el prefijo.

| Concedido            | Autoriza                                                            |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Cada permiso en cada ámbito (reservado para el rol propietario)     |
| `admin.*`            | Cada clave que comience por `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                             |

El sufijo `.*` es la forma explícita (y única) de comodín: la
entrada concedida debe terminar en `.*` para que se aplique la expansión de prefijo. Un
prefijo simple sin el asterisco (`admin.users`) en **modo explícito** autoriza **únicamente**
la clave exacta `admin.users`; no concede implícitamente las
claves situadas por debajo. Especifica `.*` cuando quieras indicar «todo lo que hay debajo».

## Composición {#composition}

Un método que enumera dos permisos en `@Auth({permissions})`
requiere *ambos* de forma predeterminada:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Para una semántica de *cualquiera de ellos*, registra `BuiltInPolicies.requireAnyPermission`
en el `PolicyEngine` y referéncialo mediante su nombre generado. El
campo `policies` de `@Auth` acepta **cadenas con nombres** de políticas (o una
expresión `{ all } / { any }` / `and|or|not` de ellas), nunca
objetos de política en línea:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Consulta [Condiciones ABAC](./abac-conditions.md) para una composición más
rica (and / or / not, hora del día, puertas MFA).

## Comparador {#matcher}

`permissionMatches(granted, required)` devuelve true cuando:

1. `granted === '*'` (comodín completo)
2. `granted === required` (coincidencia exacta)
3. `granted` termina en `.*` y `required` comienza con el prefijo
   (p. ej., `admin.users.*` cubre `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

El comparador reside en
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
lo aplica sobre un conjunto concedido (es verdadero cuando cualquier entrada concedida
cubre `required`). `@Auth({ permissions })` requiere **todos** los
permisos enumerados, cada uno resuelto mediante este comparador.

## Ámbitos {#scopes}

Se incluyen dos ámbitos de serie; ambos comparten el comparador, la
forma del registro y el mecanismo de sobrescritura: solo difieren en
dónde se almacena la concesión.

| Ámbito      | Almacenamiento                                 | Decorador                         |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

El decorador de ámbito de organización acepta un `OrgIdResolver` para que un único
permiso se aplique a una organización específica extraída de los
argumentos de la llamada:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validación {#validation}

Cada clave de permiso referenciada en una definición de rol se
valida contra el registro en tiempo de escritura:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` rechazan toda la mutación ante cualquier
clave desconocida; el registro es la fuente de verdad y los errores
tipográficos nunca llegan a la capa de persistencia.

## Consulta también {#see-also}

- [Sobrescrituras por usuario](./overrides.md) — concesiones aditivas sobre un
  único usuario sin ascender su rol.
- [Condiciones ABAC](./abac-conditions.md) — puertas sin permisos
  (ventana de tiempo, MFA, IP).
- [Modelo mental](./mental-model.md) — cómo se componen las capas.
