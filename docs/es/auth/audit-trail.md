---
sidebar_position: 5
id: "es/auth/audit-trail"
slug: "/es/docs/auth/audit-trail"
title: "Registro de auditoría"
description: "Propuesta de diseño para registrar quién autorizó una acción de la aplicación y cómo rastrearla hasta una entrada de auditoría."
locale: "es"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Registro de auditoría {#audit-trail}

:::caution{title="RFC de diseño"}
La disciplina estructurada de `audit_logs` + actor proveniente del JWT descrita aquí forma parte de la pila de autenticación planificada. El Omnitron actual solo emite la actividad del operador en el registro del demonio; la tabla de auditoría tipada y los helpers a continuación son diseños de referencia.
:::

Cada mutación relevante para la autorización llega a la tabla
`audit_logs` de la plataforma. El registro es el sustrato de
rendición de cuentas de la plataforma; sin él, la reconstrucción
posterior a un incidente es imposible en una plataforma cerrada y
anónima.

## Estructura {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Dos invariantes que la plataforma protege mecánicamente:

1. **`actorId` siempre se toma del JWT verificado**
   (helper `actorId()` en `@yourorg/auth-utils`). NUNCA se
   lee desde un DTO de solicitud. Esto cierra la clase de errores
   de suplantación de actor (falsificar el DTO para poner el nombre
   de otra persona en tu acción).
2. **La tabla `audit_logs` pertenece al nivel STRICT de RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Una consulta sin procesar `sql\`SELECT …\`` sin un contexto autenticado
   rechaza devolver filas; los únicos escritores legítimos son las
   rutas de código de la capa de servicio que se ejecutan bajo un JWT
   real o la vía de escape `'system'` (migraciones, workers).

## Qué se registra {#what-gets-logged}

| Superficie                                    | Prefijo de acción                        |
|-----------------------------------------------|------------------------------------------|
| Suspensión / bloqueo / cambio de rol de usuario | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD de roles (plataforma)                    | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Anulaciones de permisos de plataforma por usuario | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Anulaciones de permisos de organización por empleado | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Transferencia forzada de propiedad de organización (recuperación de administrador) | `admin.org.ownership.forceTransferred` |
| Ciclo de vida de la organización (aprobar / suspender / bloquear / verificar) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Moderación de tiendas                         | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Disputas                                      | `dispute.moderatorAssigned`, `dispute.resolved` |
| Autenticación (acciones con privilegios sobre un usuario) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Cada método RPC del lado de administración que muta un recurso
privilegiado escribe directamente mediante `AuditLogRepository.log()`
o delega en un servicio que lo hace (los servicios por permiso en
[Anulaciones por usuario](./overrides.md) son la plantilla
canónica).

## Invariante de recuperación + captura del actor {#recovery--actor-capture-invariant}

La superficie de recuperación administrativa
(`OrganizationsService.forceTransferOwnership`) requiere que el
operador proporcione un `reason` (mínimo 8 caracteres) y lo
captura en el registro de auditoría junto con el id del
administrador que realiza la recuperación:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

El mismo patrón se aplica a otras acciones de tipo recuperación;
el motivo se exige a nivel del esquema RPC-zod para que nunca
se vuelva opcional por convención.

## Superficie de lectura {#read-surface}

La interfaz de administración lee a través del servicio RPC `Audit`:

- `/admin/audit` — flujo global, filtrable por `action`,
  `targetType`, `targetId` y rango de fechas.
- Pestañas de auditoría por usuario o por organización — la misma
  consulta, acotada a la entidad.

La propia ruta de lectura está protegida por `admin.audit.view` y
doblemente protegida por la política STRICT de RLS en `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`deny(op, condition)` de `@kysera/rls` bloquea cuando la condición
es verdadera; si se llama sin condición, deniega **siempre**.
Combinado con `skipFor: ['system']`, las operaciones de escritura se
rechazan para todos los roles excepto `'system'`, de modo que las
entradas de auditoría solo pueden escribirse a través de la ruta
autorizada de la capa de servicio, nunca mediante un INSERT emitido
directamente por un cliente.

## Supresión de datos sensibles {#redaction}

Los objetos `details` de formato libre se escriben tal cual. Dos reglas:

1. **Nunca incluyas contraseñas, secretos ni tokens.** La forma
   convencional es `{ field: 'password', changed: true }`:
   registra que el campo cambió, no su valor.
2. **Para campos de texto de formato libre** (por ejemplo, `reason`),
   el valor se mantiene tal como lo escribió el operador. El registro
   de auditoría es interno para los administradores de la plataforma.

Un barrido de supresión sobre entradas históricas es un trabajo por
lotes independiente; consulta la lista de verificación de seguridad
para conocer el procedimiento.

## Véase también {#see-also}

- [Permisos](./permissions.md) — `admin.audit.view` y el registro
  en el que se ubica.
- [Puente RLS](./rls-bridge.md) — garantías del nivel STRICT sobre
  `audit_logs`.
- [Modelo mental](./mental-model.md) — cómo la auditoría une las
  cuatro capas.
