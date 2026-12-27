---
id: "es/titan/modules/shared-session"
slug: "/es/docs/titan/modules/shared-session"
title: "Autenticación de sesión compartida"
description: "Autoridad de sesión en vivo, revocación y permisos consistentes entre backends."
locale: "es"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Autenticación de sesión compartida {#shared-session-authentication}

`createSharedSessionAuthManager` verifica los JWT a través de `IJWTService` y vincula
las credenciales humanas a una sesión en vivo. La aplicación controla el inicio de sesión, la persistencia,
el vocabulario de roles y la creación de sesiones. Titan controla la validación de claims y la aplicación
en el transporte. [Access](../../auth/access-policy.md) proporciona las reglas de políticas puras.

## Autoridad canónica {#canonical-authority}

Usa este modo cuando la siguiente solicitud deba reflejar los cambios confirmados en las sesiones,
cuentas o permisos de roles. Devuelve la sesión y los permisos desde una única instantánea
consistente; no reconstruyas la autoridad a partir de un arreglo de permisos JWT en caché.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` devuelve `undefined` para un principal ausente o
revocado, o un registro con `userId`, `expiresAt`, `isRevoked`, `roles`
y `permissions`. Puede incluir `activeRefreshTokenId`. La suspensión de cuenta,
la prueba de MFA y las condiciones de rol pertenecen a esta consulta administrada por la aplicación. El
preset valida la respuesta y rechaza cualquier discordancia entre el sujeto y el propietario.
Los roles y permisos actuales reemplazan los claims correspondientes del JWT.

Un fallo de base de datos o RPC devuelve 503; nunca se convierte en una solicitud autenticada
ni en una falsa afirmación de que el usuario cerró sesión. Las sesiones faltantes, expiradas o revocadas
se rechazan con 401. Mantén los tokens y el material de firma fuera de los registros.

## Backends cooperativos {#cooperating-backends}

`SessionAuthorityService` de
`@omnitron-dev/titan-auth/preset/session-authority` adapta la consulta a Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` requiere **tanto**
`service_role` como `sessions.resolve`. Devuelve una instantánea mínima de autoridad,
sin credenciales portadoras. Un consumidor proporciona un callback `sessionAuthority`
que invoca este servicio a través de su cliente Netron autenticado. Configura
plazos acotados y libera ese cliente junto con la aplicación. No recurras a
permisos obsoletos cuando el propietario no esté disponible.

Despliega el endpoint propietario antes que los consumidores. Para alta disponibilidad, proporciona
instancias propietarias redundantes y una política adecuada de conmutación por error de la base de datos. La
consulta es de solo lectura; los reintentos deben mantenerse acotados. Este contrato evita tener una
segunda copia del esquema de cuentas o del motor de permisos en cada backend.

## Modo de compatibilidad con registro {#registry-compatibility-mode}

Alternativamente, proporciona `sessionRedis`, con `get(key)` y una función opcional
`sessionLookup(sessionId)` para fallos de búsqueda o caídas del registro. La consulta devuelve
`userId`, `expiresAt`, `isRevoked` y opcionalmente `activeRefreshTokenId`.
Un acierto en un registro saludable no consulta el respaldo.

El preset **nunca escribe en Redis**. Una escritura incondicional en caché después de una consulta
puede resucitar una sesión revocada concurrentemente. Restaura las entradas únicamente mediante un
adaptador serializado con la revocación. El modo de registro solo está tan actualizado como ese
protocolo de actualización; usa el modo canónico para aplicar el estado confirmado de forma inmediata.

## Credenciales y expiración {#credentials-and-expiry}

Los tokens humanos requieren claims `sub` y `sid` de tipo cadena acotados y un entero `exp`
finito y no expirado. Se rechaza cualquier sesión humana que reclame `service_role`.
Los tokens de servicio omiten `sid` y deben emitirse mediante un flujo de credenciales de
servicio controlado por separado. La herencia de roles no puede promover a un humano a ese nivel.

Netron revalida los pares persistentes respaldados por tokens antes de las llamadas, el acceso a propiedades
y las tareas principales. El contexto verificado queda vinculado a la invocación, incluidos
los getters y setters de propiedades. La expiración del token delimita las entradas de caché de autenticación.
Una invocación ya admitida conserva su instantánea; las escrituras sensibles también deben
exigir la propiedad y la autoridad vigente bajo los bloqueos de su transacción.

| Opción | Significado |
| --- | --- |
| `expectedIssuer` | Toma `omnitron` por defecto; `null` deshabilita explícitamente la comprobación del emisor |
| `sessionAuthority` | Sesión y permisos en vivo en cada validación; omite el modo de registro |
| `sessionKeyPrefix` | Espacio de nombres del registro; toma `omni:session:` por defecto |
| `cacheTtl` | Obsoleto; este preset nunca almacena en caché los resultados de autenticación |
| `cnfHmacSecret` | Comprueba la confirmación de un token de acceso frente al ID del token de actualización activo |
| `roleExpander` | Jerarquía opcional de roles de la aplicación |

La verificación de firma puede ser almacenada en caché por `IJWTService`; la autoridad en vivo es una
decisión independiente. Cuando `cnf.fp` está presente en modo canónico con un secreto
configurado, un ID de token de actualización activo faltante o modificado rechaza la credencial.
Los valores heredados del registro sin ID de token de actualización no pueden ofrecer esa garantía.
El emisor y el verificador deben acordar el secreto de vinculación y el protocolo de rotación.

## Condiciones de sesión {#session-conditions}

`evaluateSessionPolicy` de `@omnitron-dev/access/session-policy` proporciona un
evaluador puro para `requireMfa`, `maxSessionDuration` absoluto en minutos y
`timeWindows` con zonas horarias IANA. Proporciona la hora original de creación de la sesión y
la prueba persistida de MFA completado. El registro por sí solo es insuficiente. Evalúa en
cada solicitud protegida y renovación; renovar un token no debe reiniciar la antigüedad de la sesión.
Las condiciones desconocidas o mal formadas fallan de forma cerrada.

Consulta [configuración de JWT](./auth.mdx), [autenticación RPC](../netron/authentication.md)
y [emisión de tokens](../../auth/token-issuance.md) para ver el ciclo de vida circundante.
