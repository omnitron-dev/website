---
sidebar_position: 4
id: "es/auth/rls-bridge"
slug: "/es/docs/auth/rls-bridge"
title: "Puente RLS"
description: "Propuesta de diseño para trasladar los permisos de la aplicación a una política de seguridad a nivel de fila en PostgreSQL."
locale: "es"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Puente RLS {#rls-bridge}

:::caution{title="Primitivas publicadas frente a arquitectura de aplicación"}
Las primitivas de bajo nivel del puente RLS **ya se distribuyen** en
`@omnitron-dev/titan/netron/auth` y `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, además de `getCurrentRLSAuthContext` (exportado únicamente desde
`@omnitron-dev/titan/netron/auth`) y los decoradores de guardia
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` y `RlsGuardError`
(nota: `@RequireRlsContext({ permissions })` comprueba si se cumple **AL MENOS UNO** de los permisos mediante
`.some(...)`, a diferencia de `@Auth({ permissions })` de Netron, que comprueba **TODOS** los permisos).
El wrapper de aplicación de nivel superior (`createRlsInvocationWrapper`, la verificación de
`permVer` en Redis y el volcado de `touchUserActivity`) que se muestra a continuación es una
arquitectura de referencia que compones en el paquete de autenticación de tu propia aplicación.
:::

La capa de autenticación anterior controla las **llamadas**. `@kysera/rls` controla las
**filas**. Ambas utilizan la misma identidad —el `AuthContext` del usuario—
puenteada desde el wrapper de invocación de Netron hacia el ámbito AsyncLocalStorage
de @kysera RLS.

Esta página cubre el wrapper, la estructura de definición de políticas y la
aplicación por solicitud de la versión de permisos (`permVer`) que comparte
la ruta crítica del wrapper.

## El wrapper compartido {#the-shared-wrapper}

Cada backend de la flota (por ejemplo, `main`, `accounting`, `storage`,
`messaging`, `analytics`) conecta el MISMO `createRlsInvocationWrapper`
desde `@yourorg/auth-utils`. El wrapper realiza **cuatro** acciones en cada RPC autenticado:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

En `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

La referencia `deferredPermVerRedis` se inicializa en `afterCreate`
una vez que Redis puede resolverse desde el contenedor de DI; el mismo
cliente subyacente actúa tanto para la consulta de permVer como para el
destino de registro de actividad.

### Actividad de usuario {#user-activity}

La función auxiliar `touchUserActivity` ejecuta una operación atómica
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60`: como máximo una escritura
en Redis por usuario cada 60 segundos, sin importar el volumen de solicitudes en
los cinco backends. Un servicio dedicado `UserActivityFlusherService` en `main`
se ejecuta en intervalos de 30 segundos para hacer SCAN sobre el espacio de nombres
marcado como pendiente, actualizar por lotes `users.last_active_at` con un
UPDATE FROM VALUES acotado mediante `GREATEST()` (monotónico e idempotente) y
luego ejecutar UNLINK sobre las claves.

El retraso máximo entre «el usuario realizó una acción» y «`users.last_active_at`
avanza» es `windowSeconds + flushIntervalMs` ≈ 90 segundos.
No genera nuevo tráfico RPC entre backends: cada backend escribe en el
espacio de nombres compartido de Redis y solo `main` lee de él.

## Políticas RLS {#rls-policies}

Una política es una regla allow/deny/filter por tabla que se ejecuta dentro del
plugin ANTES de cada SELECT / INSERT / UPDATE / DELETE. Los constructores
`defineRLSSchema`, `allow`, `deny`, `filter` son la API real de `@kysera/rls`,
reexportada desde `@omnitron-dev/titan-database/rls`. La función de condición
recibe un `PolicyEvaluationContext`: `ctx.auth` para la identidad y
`ctx.row` (lectura/actualización/eliminación) o `ctx.data` (creación) para el
registro evaluado:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth` (un `RLSAuthContext`) transporta `userId`, `roles`,
`permissions`, `tenantId`, `attributes` e `isSystem`; el puente lo rellena
a partir del `AuthContext` de la aplicación para que la capa de base de datos
vea la misma identidad que verifican los controles del lado de la llamada.

## Niveles de plugin STRICT frente a PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Una única instancia de plugin con `allowUnfilteredQueries: true`
históricamente reduce RLS a una sugerencia informativa. El esquema se
divide en dos niveles mediante dos instancias de plugin:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Nivel       | Tablas                                                                     | Comportamiento                                                           |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Consultas sin contexto de autenticación → 0 filas / rechazadas. Vía de escape `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Las lecturas públicas anónimas funcionan. Las políticas se aplican a invocadores autenticados. |

En cada política se incluye un skipFor `'system'` como vía de escape legítima
para migraciones, trabajadores en segundo plano y transacciones explícitas
de la capa de servicio.

## Contador permVer {#permver-counter}

La clave de Redis `perm-v:{userId}` se incrementa mediante cualquier ruta de código
que modifique el conjunto de permisos efectivos de un usuario:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Puntos de incremento (producción):

| Mutación                                          | Invocador                                         |
|---------------------------------------------------|---------------------------------------------------|
| Cambio de rol de plataforma (`adminUpdateRole`)   | `UsersService.adminUpdateRole`                    |
| Concesión / revocación de sobrescritura de plataforma por usuario | `UserPermissionService.{grant,revoke,replaceAll}` |
| Concesión / revocación de sobrescritura de organización por empleado | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transferencia forzada de propiedad de organización | `OrganizationsService.forceTransferOwnership`     |

El JWT incluye la instantánea en el claim `pv`. El wrapper de invocación de cada
backend consulta el contador en vivo en cada llamada: una discrepancia ⇒
`PERMISSION_VERSION_STALE` (401) ⇒ la renovación en el cliente emite un nuevo
JWT con el conjunto actualizado.

## Fail-open en Redis {#redis-fail-open}

La comprobación de permVer se realiza bajo el principio de mejor esfuerzo: una
interrupción de Redis en la operación GET aplica comportamiento fail-open con la
etiqueta de registro `auth.permver.fail_open`, de forma análoga a
`auth.session.fail_open` (MED-2). La ruta de revocación de sesión en la base de
datos sigue siendo el mecanismo de corte autoritativo.

## Véase también {#see-also}

- [Sobrescrituras por usuario](./overrides.md) — qué desencadena un incremento.
- [Registro de auditoría](./audit-trail.md) — cada incremento queda registrado en
  la auditoría junto con la mutación que lo originó.
- Documentación oficial de `@kysera/rls` — detalles de autoría de esquemas
  más allá del puente descrito arriba.
