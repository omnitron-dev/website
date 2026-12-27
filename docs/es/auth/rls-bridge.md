---
sidebar_position: 4
id: "es/auth/rls-bridge"
slug: "/es/docs/auth/rls-bridge"
title: "Puente RLS"
description: "Propuesta de diseño para trasladar los permisos de la aplicación a una política de seguridad a nivel de fila de PostgreSQL."
locale: "es"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Puente RLS {#rls-bridge}

:::caution{title="RFC de diseño"}
La pila del puente RLS documentada aquí (envoltorio, aplicación de `permVer`, proyección genérica de políticas) es una arquitectura planificada, no lo que Omnitron incluye actualmente. Trata los fragmentos de código como formas de referencia que implementarías en tu propio paquete auth-utils.
:::

La capa de autenticación anterior controla el acceso a las **llamadas**. `@kysera/rls` controla el acceso a las
**filas**. Utilizan la misma identidad —el
`AuthContext` del usuario— puenteada desde el envoltorio de invocación de Netron
hacia el ámbito AsyncLocalStorage de RLS de @kysera.

Esta página cubre el envoltorio, la estructura de definición de políticas y
la aplicación por solicitud de la versión de permisos (`permVer`) que
comparte la ruta crítica del envoltorio.

## El envoltorio compartido {#the-shared-wrapper}

Cada backend de la flota (p. ej., `main`, `accounting`, `storage`,
`messaging`, `analytics`) conecta el MISMO
`createRlsInvocationWrapper` de `@yourorg/auth-utils`. El
envoltorio realiza **cuatro** acciones en cada RPC autenticado:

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
una vez que Redis se puede resolver desde el contenedor de DI; el mismo
cliente subyacente actúa a la vez como consulta de permVer y como
destino de registro de actividad.

### Actividad del usuario {#user-activity}

El helper `touchUserActivity` ejecuta un comando atómico
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — como máximo
una escritura en Redis por usuario cada 60 segundos, sin importar el volumen
de solicitudes en los cinco backends. Un servicio dedicado
`UserActivityFlusherService` en `main` se ejecuta en un intervalo de 30 segundos
para hacer SCAN del espacio de nombres dirty, actualizar por lotes
`users.last_active_at` con un UPDATE FROM VALUES acotado por `GREATEST()`
(monótono e idempotente) y luego hacer UNLINK de las claves.

La latencia en el peor caso desde que «el usuario hizo algo» hasta que «`users.last_active_at`
avanza» es `windowSeconds + flushIntervalMs` ≈ 90 segundos.
Sin nuevo tráfico RPC entre backends: cada backend escribe en el
espacio de nombres compartido de Redis; solo `main` lee.

## Políticas RLS {#rls-policies}

Una política es una regla por tabla de permitir/denegar/filtrar que se ejecuta dentro del
plugin ANTES de cada SELECT / INSERT / UPDATE / DELETE. Los
constructores `defineRLSSchema`, `allow`, `deny` y `filter` son la
API real de `@kysera/rls`, reexportada desde
`@omnitron-dev/titan-database/rls`. La función de condición
recibe un `PolicyEvaluationContext`: `ctx.auth` para la identidad y
`ctx.row` (lectura/actualización/eliminación) o `ctx.data` (creación) para el
registro bajo evaluación:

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

`ctx.auth` (un `RLSAuthContext`) contiene `userId`, `roles`,
`permissions`, `tenantId`, `attributes` e `isSystem`: el
puente lo rellena desde el `AuthContext` de la aplicación para que la
capa de base de datos vea la misma identidad que comprueban las puertas del lado de las llamadas.

## Niveles de plugin STRICT frente a PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Una única instancia de plugin con `allowUnfilteredQueries: true`
históricamente reduce RLS a una sugerencia consultiva. El
esquema se divide en dos niveles mediante dos instancias de plugin:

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

Cada política incorpora una cláusula skipFor `'system'` como vía de escape
legítima para migraciones, trabajadores en segundo plano y transacciones
explícitas de la capa de servicio.

## Contador permVer {#permver-counter}

La clave de Redis `perm-v:{userId}` se incrementa en cualquier ruta de código
que mute el conjunto efectivo de permisos de un usuario:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Puntos de incremento (producción):

| Mutación                                                 | Invocador                                         |
|----------------------------------------------------------|---------------------------------------------------|
| Cambio de rol de plataforma (`adminUpdateRole`)          | `UsersService.adminUpdateRole`                    |
| Concesión / revocación de anulación de plataforma por usuario | `UserPermissionService.{grant,revoke,replaceAll}` |
| Concesión / revocación de anulación de organización por empleado | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transferencia forzada de propiedad de la organización    | `OrganizationsService.forceTransferOwnership`     |

El JWT lleva la instantánea en el claim `pv`. El envoltorio de invocación
de cada backend consulta el contador en vivo en cada llamada:
discrepancia ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ la renovación del cliente
emite un nuevo JWT con el conjunto actualizado.

## Apertura ante fallos de Redis {#redis-fail-open}

La comprobación de permVer es de mejor esfuerzo: una caída de Redis en GET falla en modo
abierto (fail-open) con una etiqueta de registro `auth.permver.fail_open`, reflejando
`auth.session.fail_open` (MED-2). La ruta de revocación de sesión en el lado de la base de datos
sigue siendo el interruptor de corte autoritativo.

## Véase también {#see-also}

- [Anulaciones por usuario](./overrides.md) — qué provoca un incremento.
- [Registro de auditoría](./audit-trail.md) — cada incremento queda registrado en auditoría
  junto con la mutación que lo provocó.
- Documentación oficial de `@kysera/rls` — detalles de definición de esquemas
  más allá del puente anterior.
