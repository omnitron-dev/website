---
sidebar_position: 4
id: "es/titan/netron/authentication"
slug: "/es/docs/titan/netron/authentication"
title: "Autenticación"
description: "Referencia de AuthenticationManager, AuthorizationManager, BuiltInPolicies y AuthConfig."
locale: "es"
canonicalId: "titan/netron/authentication"
canonicalSha256: "840d9a8e0764ad0e"
---

# Autenticación {#authentication}

:::info
Esta página es la referencia de la capa Netron para `AuthConfig`,
PolicyEngine y la biblioteca `BuiltInPolicies`. Para consultar la
superficie de autorización de extremo a extremo (gramática de permisos,
anulaciones por usuario, puente RLS, auditoría), empieza en
[Autenticación y autorización](../../auth/index.md). Para los
decoradores de fachada de nivel superior que se compilan a la forma
`@Auth({policies})` descrita más abajo, consulta [Permisos →
Ámbitos](../../auth/permissions.md#scopes).
:::

Netron separa la **autenticación** (¿quién realiza la llamada?) de la
**autorización** (¿tiene permiso quien llama para hacer esto?). Dos
gestores, un único motor de políticas compartido y políticas componibles.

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

Al iniciar la aplicación, pasa los gestores de autenticación y autorización a `netron.configureAuth`. El [tutorial de sesiones](../../tutorial/03-auth.md#wire-the-module) conecta el preajuste de sesión compartida con PostgreSQL y adjunta ambos gestores antes de que se inicie el oyente HTTP.

## Una única decisión de invocación entre transportes {#one-invocation-decision-across-transports}

HTTP y los transportes persistentes de Netron utilizan la misma decisión de autorización:
ACL de servicio registradas, luego los requisitos declarados del método y después el
`authDefaultDeny` opcional. La ausencia de un gestor de autenticación o autorización nunca desactiva
un método protegido explícitamente. Configura los proveedores de identidad y de políticas requeridos;
las solicitudes sin autoridad suficiente se rechazan antes de que se ejecute el método.

Con `authDefaultDeny: true`, un método publicado necesita una ACL o una declaración
de autorización explícita. Un `@Public()` sin más representa exposición, no permiso. Declara
el acceso anónimo intencional de forma explícita. Una instancia de servicio no disponible o la falta de
metadatos de autorización produce un error de servicio no disponible en lugar de omitir
las comprobaciones. La canalización HTTP requiere el registrador de pares durante la configuración para que las
comprobaciones fallidas dispongan de la ruta de diagnóstico habitual.

La selección del servicio se produce antes de la autorización. Para evaluar las ACL y las políticas
se utiliza la identidad exacta del servicio publicado, incluidas las llamadas HTTP por lotes. Seleccionar una versión
nunca evalúa los permisos de otra versión.

## Reenvío a través de una puerta de enlace {#forwarding-through-a-gateway}

Publicar una `Interface` remota en otro punto de conexión de Netron crea un límite
de delegación. Registra una ACL de `AuthorizationManager` para el servicio o
método reenviado en esa puerta de enlace. Netron comprueba al llamante entrante real frente a esa
ACL antes de reenviar; las credenciales ascendentes de la puerta de enlace no otorgan acceso
a sus clientes. Las ACL ausentes rechazan la solicitud, incluidas las solicitudes anónimas
y las exenciones de autenticación HTTP. La revocación de una ACL se aplica a las llamadas posteriores
y a las operaciones de propiedades en conexiones existentes.

El servicio ascendente sigue aplicando sus propias guardas. Las definiciones transportan restricciones
de transporte, no políticas de autorización ejecutables, por lo que la puerta de enlace debe declarar
su propia política de delegación. Las llamadas locales de confianza a través de una interfaz conservan su
contrato dentro del proceso. Da preferencia a concesiones de método acotadas y versiones de servicio explícitas.

## Contexto de autenticación {#auth-context}

Cada llamada autenticada transporta un contexto de autenticación con:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

Esto es lo que comparan las políticas de `AuthConfig`. (`userId`, `roles`
y `permissions` son obligatorios; `scopes`, `claims`, `token` y `metadata` son
opcionales.)

## `@Auth(config)` — configuración de un método {#authconfig--configuring-a-method}

`AuthConfig` (de `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.47
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.47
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

El espacio de nombres `BuiltInPolicies` produce definiciones de políticas que puedes
registrar en el motor de políticas:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.47: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referéncialas por nombre en `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

El nombre de la política sigue la convención mostrada en el ayudante
(`role:admin`, `role:any:admin,support`, etc.): el registro
establece el nombre según la lógica del ayudante.

## Políticas personalizadas {#custom-policies}

Una política es una `PolicyDefinition`:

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
**no** hay ningún gancho de DI en el contexto; captura por cierre las dependencias que necesite tu
política. Dentro de cualquier método de servicio `@Public()`, lee la autenticación verificada y
los metadatos de solicitud de la invocación actual mediante
`getCurrentInvocationContext()` de `@omnitron-dev/titan/netron`.

## Registro de auditoría, sesiones, comprobaciones de origen y autenticación WebSocket {#audit-sessions-origin-and-ws-auth}

Más allá del motor de políticas, `@omnitron-dev/titan/netron/auth` y
`@omnitron-dev/titan/netron/transport/websocket` exportan bloques de construcción de seguridad
complementarios:

| Exportación | Punto de entrada | Rol |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Registro de auditoría estructurado de autenticación/RPC con destinos en archivo o en memoria |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Seguimiento de sesiones en el servidor y comprobaciones de revocación |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verificación exacta de `Origin` para solicitudes de navegador autenticadas con cookies |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Aceptar tanto cookies solo HTTP como tokens `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autenticar el protocolo de enlace de actualización y revalidar credenciales WS por invocación |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Vincular un `AuthContext` ambiental fijo a un transporte local de confianza (por ejemplo, un socket Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Decoradores de guarda RLS y mapeadores de contexto de autenticación a RLS |

## ACL a nivel de servicio frente a `@Auth` a nivel de método {#class-level-vs-method-level}

:::warning{title="`@Auth` es solo a nivel de método en `v0.4.47`"}
**No** coloques `@Auth(...)` sobre una declaración de clase `@Service`: `@Auth` está
tipado como un decorador de método, y el autorizador de Netron solo inspecciona metadatos
`METHOD_AUTH` a nivel de método (nunca lee `@Auth` a nivel de clase ni
`AuthConfig.inherit` / `override`).
:::

Para aplicar una política predeterminada en todos los métodos de un servicio y anular
métodos concretos, registra una ACL de servicio en `AuthorizationManager` (usando
`__override: true` en una ACL de método para reemplazar el valor predeterminado del servicio) y habilita
`authDefaultDeny: true` en `NetronOptions` — mediante
`new Netron(logger, { authDefaultDeny: true })` o
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(nota: `netron.configureAuth(...)` solo acepta
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` y no acepta
`authDefaultDeny`). Para comprobaciones de ACL independientes fuera de `Netron`, pasa
`{ authDefaultDeny: true }` directamente a
`new AuthorizationManager(logger, { authDefaultDeny: true })` (exigiendo una
ACL coincidente antes de la omisión de superadministrador; `AuthorizationManager` independiente
no inspecciona los decoradores de método):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Instalar la autoridad HTTP antes de escuchar {#install-http-authority-before-listening}

Configura la autenticación nativa y la seguridad de cookies antes de iniciar el transporte
HTTP. No accedas a la canalización de middleware privada de un transporte desde un
gancho `afterStart`: en ese punto el socket ya puede aceptar solicitudes.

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

El servidor HTTP instala estas puertas durante la vinculación de pares, antes de `listen`, tanto
para invocaciones individuales como por lotes. Configurar la seguridad HTTP después del inicio
del transporte se rechaza. Eximir un inicio de sesión inicial del CSRF de doble envío no lo
exime de la puerta de `Origin`.

`httpSecurity.authenticateEndpoint` controla el punto de conexión integrado `/netron/authenticate`.
Por defecto es `'enabled'` para clientes existentes. Las aplicaciones con su
propio servicio de inicio de sesión nativo deben establecerlo en `'disabled'`: la ruta integrada entonces
devuelve 404 sin ejecutar el proveedor de credenciales ni devolver un contexto de autenticación.
Cuando está habilitado, aplica la política de `Origin` configurada incluso cuando no se envía ninguna cookie.
La lista de exención CSRF de RPC no exime a este punto de conexión de la validación de `Origin`.

El transporte HTTP de Node rechaza los cuerpos de solicitud declarados o transmitidos en flujo que superen
`maxRequestSize` con HTTP 413 antes de invocar un servicio. El rechazo no debe escapar
de la devolución de llamada de solicitud de Node ni terminar el servidor. La desconexión del cliente también cancela
un flujo de respuesta pendiente, incluso cuando la respuesta pasa a estar lista después de que la
conexión ya se haya cerrado.

El verificador de credenciales puede resolver una sesión opaca frente a una base de datos; no se requiere
un JWT. `AuthenticationManager` almacena en caché los tokens verificados de forma predeterminada
(TTL de `60_000` ms, `10_000` entradas), realiza una clonación superficial de `AuthContext` por admisión
(`bindToken`) para que dos tokens o dispositivos que comparten un mismo principal permanezcan independientes en
`contextTokens`, pasa `{ transport, serviceName, methodName }` resuelto por el servidor
a `validateToken(token, target)` para tokens de servicio con ámbito de método y devuelve
`AuthenticationUnavailableError` (HTTP `503`) si una invalidación de caché compite con
una comprobación en curso. Tras revocar una sesión en su origen, invalida la caché local
en **cada** instancia de servicio (`netron.revokeToken` /
`netron.revokeUserSessions`, confirmando el cambio en el origen antes de invalidar),
o bien desactiva la caché de tokens de autenticación si la revocación debe surtir efecto en la
siguiente invocación HTTP o WebSocket activa sin invalidación entre instancias.
Las transiciones de estado sensibles deben volver a comprobar la propiedad de la sesión dentro de
la misma transacción que modifica la credencial.

`issueTokens` y `clearTokens` publican cookies a través del ámbito nativo de la solicitud.
Nunca aceptes metadatos de emisión de tokens ni `authContext` de un cliente. El transporte
HTTP reconstruye la autoridad a partir de la credencial verificada. Un servicio que use
`withAuthRLSContext` puede leer el ámbito actual del servidor mediante
`getCurrentRLSAuthContext()`; las invocaciones anónimas deben recibir su propio ámbito
vacío en lugar de heredar un actor envolvente.

## Fallo de verificación frente a fallo de servicio {#verification-failure-versus-service-failure}

Una credencial rechazada y un verificador de credenciales no disponible tienen significados
distintos. Devuelve el resultado habitual de credencial no válida para un token que el
verificador comprobó y rechazó correctamente. Lanza `AuthenticationUnavailableError`
ante un fallo de base de datos, del proveedor de identidad o de infraestructura de verificación equivalente.
El tiempo de espera agotado de la autenticación nativa utiliza el mismo resultado de no disponible.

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
`authentication_unavailable`; no ejecuta un manejador anónimo ni borra
cookies. Esta distinción se conserva en solicitudes individuales y en lotes tanto secuenciales
como en paralelo. Permite que un editor conserve su borrador durante una interrupción sin
conceder autoridad a partir de una identidad almacenada en caché en el navegador. La respuesta pública omite el
error subyacente de la base de datos o del proveedor.

## Semántica de fallos {#failure-semantics}

La ruta de aplicación de políticas de Netron lanza un `TitanError` simple que incluye un
**código** de error (no las subclases `AuthError`/`PermissionError`):

| Fallo                              | Excepción lanzada                            | Código / Estado              |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Sin credenciales                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token inválido                     | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticado pero política denegada | `TitanError`                                 | `FORBIDDEN` / 403            |

Distingue por el **código**, no por la clase — p. ej.
`err.code === ErrorCode.UNAUTHORIZED` frente a `ErrorCode.FORBIDDEN` (o el
estado HTTP 401/403). Las clases `AuthError` / `PermissionError` sí
existen en el módulo de errores (ambas extienden `HttpError`, que a su vez extiende
`TitanError`), pero la capa de autenticación no las instancia, por lo que
`instanceof AuthError` no coincidirá con un error de autenticación lanzado.

## Antipatrones {#anti-patterns}

- **Comprobaciones de autenticación en el cuerpo de los métodos.** Desvirtúa el marco de políticas.
  Usa `@Auth(...)`. Las comprobaciones en línea duplican la política y divergen
  del resto del código base.
- **Un único superámbito (`'admin'`).** Un modelo de ámbitos plano colapsa
  al crecer. Prefiere ámbitos jerárquicos (`orders:*`,
  `orders:read`, `orders:write`) para poder otorgar el mínimo privilegio.
- **La autenticación como única comprobación.** La autenticación indica *quién* puede llamar. No
  indica *si la entrada es válida* ni *si el recurso está`
  en el estado adecuado*. Combínala con `@Validate` y comprobaciones de dominio.
