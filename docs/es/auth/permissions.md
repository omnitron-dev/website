---
sidebar_position: 1
id: "es/auth/permissions"
slug: "/es/docs/auth/permissions"
title: "Permisos"
description: "Comprueba cómo coinciden los patrones de permisos en el núcleo compartido de acceso y dónde debe hacer cumplir el resultado una aplicación."
locale: "es"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Permisos {#permissions}

La coincidencia de permisos está implementada en [el núcleo compartido de acceso](./access-policy.md).
`@Auth({ permissions })` de Netron utiliza coincidencia **explícita**. Las políticas de aplicación
pueden elegir coincidencia **jerárquica**, el valor predeterminado de `access/permissions`.
Los ejemplos de esta página describen puertas de transporte y catálogos de aplicación;
los roles de operador del supervisor siguen siendo una política independiente.

## Gramática {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Ejemplos                                  | Notas                                             |
|-------------|-------------------------------------------|---------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Dominio de nivel superior                         |
| `resource`  | `users`, `shops`, `employees`             | Entidad dentro del ámbito (`scope`)               |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbo sobre el recurso                            |
| `sub`       | `own`, `assigned`                         | Refinamiento opcional (p. ej., `posts.edit.own`)  |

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

| Concedido            | Autoriza                                                                         |
|----------------------|----------------------------------------------------------------------------------|
| `*`                  | Todos los permisos en todos los ámbitos (reservado para el rol de propietario)   |
| `admin.*`            | Toda clave que empiece por `admin.` (`admin.users.list`, `admin.users.ban`, …)   |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                         |

El sufijo `.*` es la forma de comodín explícita (y la única): la entrada
concedida debe terminar en `.*` para que se aplique la expansión de prefijo. Un
prefijo simple sin el asterisco (`admin.users`) en **modo explícito** autoriza **solo**
la clave exacta `admin.users` — no concede implícitamente las claves
inferiores. Escribe `.*` explícitamente cuando quieras decir «todo lo que está
debajo de aquí».

## Composición {#composition}

Un método que enumera dos permisos en `@Auth({permissions})`
requiere *ambos* de forma predeterminada:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Para una semántica de *cualquiera de ellos*, registra `BuiltInPolicies.requireAnyPermission`
en `PolicyEngine` y haz referencia a ella por su nombre generado. El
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
rica (and / or / not, franja horaria, puertas de MFA).

## Comparador {#matcher}

`permissionMatches(granted, required)` devuelve verdadero cuando:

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
lo aplica sobre un conjunto concedido (verdadero cuando cualquier entrada concedida
cubre `required`). `@Auth({ permissions })` requiere **todos** los
permisos enumerados, cada uno resuelto mediante este comparador.

## Ámbitos {#scopes}

:::caution{title="Patrón propiedad de la aplicación"}
`@omnitron-dev/access` y `@omnitron-dev/titan` incluyen el comparador de permisos
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) y la puerta
`@Auth({ permissions, policies })` de Netron. Los decoradores específicos de ámbito
(`@RequirePlatformPermission`, `@RequireOrgPermission`), las tablas de roles y
las constantes de catálogo (`PLATFORM_PERMISSIONS`) son **patrones de la capa de aplicación**
que defines sobre esas primitivas — no son exportaciones preempaquetadas.
:::

Una distribución multiinquilino habitual define dos ámbitos de aplicación que comparten el
mismo comparador, la misma forma de registro y el mismo mecanismo de anulaciones, diferenciándose solo en dónde
se almacena cada concesión:

| Ámbito      | Almacenamiento típico en la aplicación              | Decorador personalizado de ejemplo |
|-------------|-----------------------------------------------------|------------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`    |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`       |

Cuando implementes un decorador de ámbito de organización en tu aplicación, haz que acepte
un `OrgIdResolver` para que una clave de permiso quede acotada a una organización extraída
de los argumentos de la llamada:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validación {#validation}

Valida cada clave de permiso referenciada en una mutación de rol de aplicación
frente al catálogo de tu aplicación usando `isValidPermissionKey` de
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Rechaza toda la mutación de creación o actualización de rol en el servicio de tu aplicación
ante cualquier clave desconocida — el catálogo es la fuente de verdad para que los errores tipográficos nunca
lleguen a la persistencia.

## Véase también {#see-also}

- [Anulaciones por usuario](./overrides.md) — concesiones aditivas en un
  único usuario sin cambiar su rol.
- [Condiciones ABAC](./abac-conditions.md) — puertas no basadas en permisos
  (ventana de tiempo, MFA, IP).
- [Modelo mental](./mental-model.md) — cómo se componen las capas.
