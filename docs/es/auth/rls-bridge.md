---
sidebar_position: 4
id: "es/auth/rls-bridge"
slug: "/es/docs/auth/rls-bridge"
title: "Puente RLS"
description: "Propuesta de diseño para llevar los permisos de la aplicación a una política de seguridad a nivel de fila en PostgreSQL."
locale: "es"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Puente RLS {#rls-bridge}

:::caution{title="Primitivas incluidas frente a arquitectura de la aplicación"}
Las primitivas de bajo nivel del puente RLS **ya se incluyen** en
`@omnitron-dev/titan/netron/auth` y `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, además de los decoradores de guarda
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` y `RlsGuardError`.
El envoltorio de aplicación de mayor nivel (`createRlsInvocationWrapper`, la aplicación
de `permVer` en Redis y el vaciado de `touchUserActivity`) que se muestra a continuación es una
arquitectura de referencia que puedes componer en el paquete de autenticación de tu propia aplicación.
:::

La capa de autenticación anterior controla el acceso a **llamadas**. `@kysera/rls` controla el acceso a
**filas**. Ambas utilizan la misma identidad —el `AuthContext`
del usuario—, enlazada desde el envoltorio de invocación de Netron
hacia el ámbito AsyncLocalStorage de @kysera RLS.

Esta página cubre el envoltorio, la estructura de creación de políticas y
la validación por petición de la versión de permisos (`permVer`) que
comparte la ruta crítica del envoltorio.

## El envoltorio compartido {#the-shared-wrapper}

Cada backend de la flota (por ejemplo, `main`, `accounting`, `storage`,
`messaging`, `analytics`) conecta el MISMO
`createRlsInvocationWrapper` de `@yourorg/auth-utils`. El
envoltorio realiza **cuatro** tareas en cada RPC autenticada:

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

La referencia `deferredPermVerRedis` se rellena en `afterCreate`
una vez que Redis se puede resolver desde el contenedor DI; el mismo
cliente subyacente actúa tanto como consulta de permVer y como
receptor del registro de actividad.

### Actividad del usuario {#user-activity}

El helper `touchUserActivity` ejecuta una operación atómica
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` —como máximo
una escritura en Redis por usuario cada 60 segundos, sin importar el volumen
de peticiones entre los cinco backends—. Un servicio dedicado
`UserActivityFlusherService` en `main` se ejecuta en intervalos de 30 segundos
para hacer SCAN sobre el espacio de nombres sucio, actualizar por lotes
`users.last_active_at` mediante un UPDATE FROM VALUES limitado con `GREATEST()`
(monótono e idempotente) y luego hacer UNLINK de las claves.

El retardo en el peor caso desde que «el usuario hizo algo» hasta que «`users.last_active_at`
avanza» es de `windowSeconds + flushIntervalMs` ≈ 90 segundos.
No genera nuevo tráfico RPC entre backends: cada backend escribe en el
espacio de nombres compartido de Redis y solo `main` lee de él.

## Políticas RLS {#rls-policies}

Una política es una regla allow/deny/filter por tabla que se ejecuta dentro del
plugin ANTES de cada SELECT / INSERT / UPDATE / DELETE. Los
constructores `defineRLSSchema`, `allow`, `deny` y `filter` son la
API real de `@kysera/rls`, reexportada desde
`@omnitron-dev/titan-database/rls`. La función de condición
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
`permissions`, `tenantId`, `attributes` e `isSystem`: el
puente lo rellena a partir del `AuthContext` de la aplicación para que la
capa de base de datos vea la misma identidad que comprueban las guardas en las llamadas.

## Niveles de plugin STRICT frente a PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Una única instancia del plugin con `allowUnfilteredQueries: true`
reduce históricamente RLS a una mera sugerencia informativa. El
esquema se divide en dos niveles mediante dos instancias del plugin:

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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Las consultas sin contexto de autenticación → 0 filas / rechazadas. Vía de escape `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Las lecturas públicas anónimas funcionan. Las políticas se aplican a invocadores autenticados. |

Un skipFor `'system'` está integrado en cada política como la vía
de escape legítima para migraciones, workers en segundo plano y transacciones
explícitas de la capa de servicio.

## Contador permVer {#permver-counter}

La clave de Redis `perm-v:{userId}` se incrementa en cualquier ruta de código
que mute el conjunto efectivo de permisos de un usuario:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Puntos de incremento (producción):

| Mutación                                                                  | Invocador                                         |
|---------------------------------------------------------------------------|---------------------------------------------------|
| Cambio de rol de plataforma (`adminUpdateRole`)                           | `UsersService.adminUpdateRole`                    |
| Concesión / revocación de anulación de plataforma por usuario             | `UserPermissionService.{grant,revoke,replaceAll}` |
| Concesión / revocación de anulación de organización por empleado          | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transferencia forzada de propiedad de organización                        | `OrganizationsService.forceTransferOwnership`     |

El JWT incluye la instantánea en el claim `pv`. El envoltorio de
invocación de cada backend consulta el contador en vivo en cada llamada:
si no coincide ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ la actualización del cliente
emite un nuevo JWT con el conjunto actualizado.

## Apertura ante fallos de Redis (fail-open) {#redis-fail-open}

La comprobación de permVer se realiza bajo el principio de mejor esfuerzo: una caída de Redis en una operación GET
falla en abierto (fail-open) con la etiqueta de registro `auth.permver.fail_open`, reflejando
`auth.session.fail_open` (MED-2). La ruta de revocación de sesión en la base de datos
sigue siendo el interruptor de corte definitivo.

## Véase también {#see-also}

- [Anulaciones por usuario](./overrides.md) — qué provoca un incremento.
- [Registro de auditoría](./audit-trail.md) — cada incremento queda registrado en auditoría
  junto con la mutación que lo provocó.
- Documentación oficial de `@kysera/rls` — detalles sobre la redacción de esquemas
  más allá del puente descrito anteriormente.
