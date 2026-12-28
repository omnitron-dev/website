---
sidebar_position: 4
id: "es/titan/netron/authentication"
slug: "/es/docs/titan/netron/authentication"
title: "Autenticación"
description: "Referencia de AuthenticationManager, AuthorizationManager, BuiltInPolicies y AuthConfig."
locale: "es"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Autenticación {#authentication}

:::info
Esta página es la referencia de la capa Netron para `AuthConfig`,
PolicyEngine y la biblioteca `BuiltInPolicies`. Para consultar la
superficie de autorización de extremo a extremo (gramática de permisos,
anulaciones por usuario, puente RLS y auditoría), comienza en
[Autenticación y autorización](../../auth/index.md). Para ver los
decoradores de fachada de más alto nivel que se compilan en la forma
`@Auth({policies})` mostrada más abajo, consulta [Permisos →
Ámbitos](../../auth/permissions.md#scopes).
:::

Netron separa la **autenticación** (¿quién es el llamante?) de la
**autorización** (¿tiene permiso este llamante para hacer esto?). Dos
gestores, un motor de políticas compartido y políticas componibles.

Ruta de importación:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Los dos gestores {#the-two-managers}

| Gestor                   | Función                                                        |
| ------------------------ | -------------------------------------------------------------- |
| `AuthenticationManager`  | Validar credenciales y producir un contexto de autenticación   |
| `AuthorizationManager`   | Evaluar políticas frente al contexto de autenticación          |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Al iniciar la aplicación, pasa los gestores de autenticación y autorización a `netron.configureAuth`. El [tutorial de sesiones](../../tutorial/03-auth.md#wire-the-module) conecta el ajuste preestablecido de sesión compartida a PostgreSQL y adjunta ambos gestores antes de que comience a escuchar el servidor HTTP.

## Una única decisión de invocación entre transportes {#one-invocation-decision-across-transports}

HTTP y los transportes persistentes de Netron utilizan la misma decisión de
autorización: las ACL de servicio registradas, luego los requisitos de método
declarados y, por último, el parámetro opcional `authDefaultDeny`. La ausencia de
un gestor de autenticación o de autorización nunca desactiva un método protegido
explícitamente. Configura los proveedores de identidad y de políticas requeridos;
las solicitudes sin autoridad suficiente se rechazan antes de ejecutar el método.

Con `authDefaultDeny: true`, un método publicado necesita una ACL o una
declaración explícita de autorización. Un `@Public()` aislado indica exposición,
no permiso. Declara de forma explícita el acceso anónimo intencional. Una instancia
de servicio no disponible o la falta de metadatos de autorización produce un error
de servicio no disponible en lugar de omitir las comprobaciones. La canalización HTTP
requiere el registrador de pares durante la configuración para que las
comprobaciones fallidas sigan la ruta de diagnóstico normal.

La selección del servicio ocurre antes de la autorización. Se utiliza la identidad
exacta del servicio publicado para evaluar la ACL y las políticas, incluidas las
llamadas HTTP por lotes. Seleccionar una versión nunca evalúa los permisos de
otra versión.

## Reenvío a través de una pasarela {#forwarding-through-a-gateway}

Publicar una `Interface` remota en otro punto final de Netron crea un límite
de delegación. Registra una ACL de `AuthorizationManager` para el servicio o
método reenviado en esa pasarela. Netron comprueba al llamante entrante real
frente a esa ACL antes de reenviar; las credenciales ascendentes de la pasarela
no otorgan acceso a sus clientes. La ausencia de ACL rechaza la solicitud,
incluidas las solicitudes anónimas y las exenciones de autenticación HTTP. La
revocación de ACL se aplica a las llamadas posteriores y a las operaciones de
propiedades en conexiones existentes.

El servicio ascendente sigue aplicando sus propios guardias. Las definiciones
transportan restricciones de transporte, no políticas de autorización
ejecutables, por lo que la pasarela debe declarar su propia política de
delegación. Las llamadas locales de confianza a través de una interfaz conservan
su contrato en proceso. Prefiere concesiones de método estrictas y versiones de
servicio explícitas.

## Contexto de autenticación {#auth-context}

Cada llamada autenticada transporta un contexto de autenticación con:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Esto es contra lo que coinciden las políticas de `AuthConfig`. (`userId`,
`roles` y `permissions` son obligatorios; `scopes` es opcional).

## `@Auth(config)` — configuración de un método {#authconfig--configuring-a-method}

`AuthConfig` (de `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

Uso:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

La misma configuración también se acepta en línea mediante `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Elige un único estilo por proyecto.

## `BuiltInPolicies` — definiciones de políticas reutilizables {#builtinpolicies--reusable-policy-definitions}

El espacio de nombres `BuiltInPolicies` produce definiciones de políticas que
puedes registrar en el motor de políticas:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referéncialas por nombre en `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

El nombre de la política sigue la convención mostrada en el helper
(`role:admin`, `role:any:admin,support`, etc.) — el registro establece el
nombre según la lógica del helper.

## Políticas personalizadas {#custom-policies}

Una política es un `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

El contexto pasado a `evaluate` es un `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Ten en cuenta que **no** existe `context.args` (usa `context.method?.args`) y
**no** hay ningún gancho de DI en el contexto — captura mediante cierre (closure)
las dependencias que necesite tu política. Dentro de cualquier método de servicio
`@Public()`, lee los metadatos verificados de autenticación y solicitud de la
invocación actual mediante `getCurrentInvocationContext()` de
`@omnitron-dev/titan/netron`.

## Registro de auditoría, sesiones, comprobaciones de origen y autenticación WebSocket {#audit-sessions-origin-and-ws-auth}

Más allá del motor de políticas, `@omnitron-dev/titan/netron/auth` y
`@omnitron-dev/titan/netron/transport/websocket` exportan bloques de
construcción de seguridad complementarios:

| Exportación | Punto de entrada | Rol |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Registro de auditoría estructurado de autenticación/RPC con destinos en archivo o en memoria |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Seguimiento de sesiones en el servidor y comprobaciones de revocación |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verificación exacta de `Origin` para solicitudes de navegador autenticadas con cookies |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Aceptar cookies solo HTTP o tokens `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autenticar handshakes de actualización y revalidar credenciales WS por invocación |

## Nivel de clase frente a nivel de método {#class-level-vs-method-level}

Ambos funcionan; el nivel de método anula el nivel de clase para ese método:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Usa los indicadores `inherit` / `override` en `AuthConfig` para controlar la
semántica de combinación en casos granulares.

## Instalar la autoridad HTTP antes de escuchar {#install-http-authority-before-listening}

Configura la autenticación nativa y la seguridad de cookies antes de iniciar el
transporte HTTP. No accedas a la canalización privada de middleware de un
transporte desde un gancho `afterStart`: en ese momento el socket ya puede
aceptar solicitudes.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

El servidor HTTP instala estas puertas durante la vinculación de pares, antes de
`listen`, tanto para invocaciones individuales como por lotes. Configurar la
seguridad HTTP después del inicio del transporte se rechaza. Eximir un inicio de
sesión inicial de la protección CSRF de doble envío no lo exime de la puerta de
`Origin`.

`httpSecurity.authenticateEndpoint` controla el punto final integrado
`/netron/authenticate`. Su valor predeterminado es `'enabled'` para los clientes
existentes. Las aplicaciones con su propio servicio nativo de inicio de sesión
deben establecerlo en `'disabled'`: la ruta integrada devolverá entonces 404 sin
ejecutar el proveedor de credenciales ni devolver un contexto de autenticación.
Cuando está habilitado, aplica la política de `Origin` configurada incluso cuando
no se envía ninguna cookie. La lista de exenciones CSRF de RPC no exime a este
punto final de la validación de `Origin`.

El transporte HTTP de Node rechaza los cuerpos de solicitud declarados o
transmitidos por flujo que superen `maxRequestSize` con HTTP 413 antes de
invocar un servicio. El rechazo no debe escapar de la devolución de llamada de
solicitud de Node ni terminar el servidor. La desconexión de un cliente también
cancela un flujo de respuesta pendiente, incluso cuando la respuesta queda lista
después de que la conexión ya se haya cerrado.

El verificador de credenciales puede resolver una sesión opaca frente a una base
de datos; no se requiere un JWT. Desactiva la caché de tokens de autenticación
si la revocación de roles o sesiones debe surtir efecto en la misma solicitud
siguiente y no existe un protocolo explícito de invalidación de caché. Las
transiciones de estado sensibles deben volver a comprobar la propiedad de la
sesión dentro de la misma transacción que modifica la credencial.

`issueTokens` y `clearTokens` publican cookies a través del ámbito de solicitud
nativo. Nunca aceptes metadatos de emisión de tokens ni `authContext` de un
cliente. El transporte HTTP reconstruye la autoridad a partir de la credencial
verificada. Un servicio que use `withAuthRLSContext` puede leer el ámbito de
servidor actual mediante `getCurrentRLSAuthContext()`; las invocaciones anónimas
deben recibir su propio ámbito vacío en lugar de heredar un actor envolvente.

## Fallo de verificación frente a fallo del servicio {#verification-failure-versus-service-failure}

Una credencial rechazada y un verificador de credenciales no disponible tienen
significados distintos. Devuelve el resultado habitual de credencial no válida
para un token que el verificador comprobó y rechazó correctamente. Lanza
`AuthenticationUnavailableError` ante un fallo de la base de datos, del
proveedor de identidad o de una infraestructura de verificación equivalente. El
tiempo de espera agotado de la autenticación nativa utiliza el mismo resultado de
indisponibilidad.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Un verificador no disponible devuelve HTTP 503 con el código de error estable
`authentication_unavailable`; no ejecuta un manejador anónimo ni borra cookies.
Esta distinción se conserva en solicitudes individuales y en lotes tanto
secuenciales como paralelos. Permite que un editor conserve su borrador durante
una interrupción sin otorgar autoridad a partir de una identidad almacenada en
caché del navegador. La respuesta pública omite el error subyacente de la base de
datos o del proveedor.

## Semántica de fallos {#failure-semantics}

La ruta de aplicación de Netron lanza un `TitanError` simple que porta un
**código** de error (no las subclases `AuthError`/`PermissionError`):

| Fallo                              | Excepción lanzada                            | Código / Estado              |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Sin credenciales                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token no válido                    | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticado pero política denegada | `TitanError`                                 | `FORBIDDEN` / 403            |

Discrimina por el **código**, no por la clase — p. ej.
`err.code === ErrorCode.UNAUTHORIZED` frente a `ErrorCode.FORBIDDEN` (o el
estado HTTP 401/403). Las clases `AuthError` / `PermissionError` sí existen en
el módulo de errores (ambas extienden `HttpError`, que extiende `TitanError`),
pero la capa de autenticación no las instancia, por lo que `instanceof AuthError`
no coincidirá con un error de autenticación lanzado.

## Antipatrones {#anti-patterns}

- **Comprobaciones de autenticación en cuerpos de métodos.** Desvirtúa el marco
  de políticas. Usa `@Auth(...)`. Las comprobaciones en línea duplican la
  política y divergen del resto de la base de código.
- **Un único superámbito (`'admin'`).** Un modelo plano de ámbitos colapsa al
  crecer. Prefiere ámbitos jerárquicos (`orders:*`, `orders:read`,
  `orders:write`) para poder conceder el mínimo privilegio.
- **La autenticación como única comprobación.** La autenticación indica *quién*
  puede llamar. No indica *si la entrada es válida* ni *si el recurso está en el
  estado correcto*. Combínala con `@Validate` y comprobaciones de dominio.
