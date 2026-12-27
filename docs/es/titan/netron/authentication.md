---
sidebar_position: 4
id: "es/titan/netron/authentication"
slug: "/es/docs/titan/netron/authentication"
title: "Autenticación"
description: "Gestores AuthenticationManager y AuthorizationManager, BuiltInPolicies y AuthConfig."
locale: "es"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Autenticación {#authentication}

:::info
Esta página es la referencia de la capa Netron para `AuthConfig`,
PolicyEngine y la biblioteca `BuiltInPolicies`. Para conocer la
superficie completa de autorización (gramática de permisos,
anulaciones por usuario, puente RLS, auditoría), comienza en
[Autenticación y Autorización](../../auth/index.md). Para ver
los decoradores de fachada de mayor nivel que compilan a la forma
`@Auth({policies})` siguiente, consulta [Permisos →
Ámbitos](../../auth/permissions.md#scopes).
:::

Netron separa la **autenticación** (¿quién es el llamador?) de la
**autorización** (¿tiene este llamador permiso para hacer esto?). Dos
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

| Gestor                   | Función                                                      |
| ------------------------ | ------------------------------------------------------------ |
| `AuthenticationManager`  | Validar credenciales y producir un contexto de autenticación |
| `AuthorizationManager`   | Evaluar políticas frente al contexto de autenticación        |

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

Al iniciar la aplicación, pasa los gestores de autenticación y autorización a `netron.configureAuth`. El [tutorial de sesiones](../../tutorial/03-auth.md#wire-the-module) conecta el ajuste preestablecido de sesión compartida a PostgreSQL y adjunta ambos gestores antes de que arranque el listener HTTP.

## Una única decisión de invocación entre transportes {#one-invocation-decision-across-transports}

HTTP y los transportes persistentes de Netron utilizan la misma decisión de autorización:
primero las ACL de servicio registradas, luego los requisitos de método declarados y después el valor opcional
`authDefaultDeny`. La ausencia de un gestor de autenticación o autorización nunca desactiva
un método protegido explícitamente. Configura los proveedores de identidad y de políticas requeridos;
las solicitudes sin autoridad suficiente se rechazan antes de que se ejecute el método.

Con `authDefaultDeny: true`, un método publicado necesita una ACL o una declaración
explícita de autorización. Un `@Public()` por sí solo es exposición, no permiso. Declara
explícitamente el acceso anónimo intencional. Una instancia de servicio no disponible o la falta de
metadatos de autorización produce un error de servicio no disponible en lugar de omitir
las comprobaciones. La canalización HTTP requiere el registrador del par durante la configuración para que las comprobaciones fallidas sigan la ruta de diagnóstico normal.

La selección del servicio ocurre antes de la autorización. Se utiliza la identidad exacta del servicio publicado
para evaluar la ACL y las políticas, incluidas las llamadas HTTP por lotes. Seleccionar una versión
nunca evalúa los permisos de otra versión.

## Reenvío a través de una puerta de enlace {#forwarding-through-a-gateway}

Publicar una `Interface` remota en otro endpoint de Netron crea una frontera de
delegación. Registra una ACL de `AuthorizationManager` para el servicio o
método reenviado en esa puerta de enlace. Netron comprueba al llamador entrante real frente a esa
ACL antes de reenviar; las credenciales de la puerta de enlace hacia el servicio ascendente no otorgan acceso
a sus clientes. La falta de ACL rechaza la solicitud, incluidas las solicitudes anónimas
y las exenciones de autenticación HTTP. La revocación de una ACL se aplica a las llamadas posteriores
y a las operaciones de propiedades en conexiones existentes.

El servicio ascendente sigue aplicando sus propias guardas. Las definiciones transportan restricciones
de transporte, no políticas de autorización ejecutables, por lo que la puerta de enlace debe declarar
su propia política de delegación. Las llamadas locales de confianza a través de una interfaz conservan su
contrato en proceso. Da preferencia a concesiones de métodos específicas y a versiones de servicio explícitas.

## Contexto de autenticación {#auth-context}

Cada llamada autenticada lleva un contexto de autenticación con:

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

Esto es contra lo que se evalúan las políticas de `AuthConfig`. (`userId`, `roles`
y `permissions` son obligatorios; `scopes` es opcional.)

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

Elige un estilo por proyecto.

## `BuiltInPolicies` — definiciones de políticas reutilizables {#builtinpolicies--reusable-policy-definitions}

El espacio de nombres `BuiltInPolicies` genera definiciones de políticas que puedes
registrar en el motor de políticas:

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

Referéncialas por su nombre en `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

El nombre de la política sigue la convención mostrada en el helper
(`role:admin`, `role:any:admin,support`, etc.); el registro
establece el nombre según la lógica del helper.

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
**no** hay un hook de DI en el contexto: captura mediante clausura las dependencias que necesite tu
política. Las formas exactas se encuentran en `netron/auth/policy-engine.ts`
y `netron/auth/types.ts`.

## Nivel de clase frente a nivel de método {#class-level-vs-method-level}

Ambos funcionan; el nivel de método anula al nivel de clase para ese método:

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

Usa los indicadores `inherit` / `override` en `AuthConfig` para controlar
la semántica de combinación en casos de control granular.

## Instalar la autoridad HTTP antes de escuchar {#install-http-authority-before-listening}

Configura la autenticación nativa y la seguridad de las cookies antes de iniciar el transporte
HTTP. No accedas a la canalización privada de middleware de un transporte desde un
hook `afterStart`: en ese momento el socket ya puede aceptar solicitudes.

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

El servidor HTTP instala estas barreras durante el enlace del par, antes de `listen`, tanto
para invocaciones individuales como por lotes. Configurar la seguridad HTTP después del inicio del transporte
es rechazado. Eximir un inicio de sesión inicial de la protección CSRF de doble envío no
lo exime de la barrera de Origin.

`httpSecurity.authenticateEndpoint` controla el endpoint integrado `/netron/authenticate`.
Su valor predeterminado es `'enabled'` para los clientes existentes. Las aplicaciones que cuentan con su
propio servicio nativo de inicio de sesión deben establecerlo en `'disabled'`: en ese caso, la ruta integrada
devuelve 404 sin ejecutar el proveedor de credenciales ni devolver un contexto de autenticación.
Cuando está habilitado, aplica la política de Origin configurada incluso cuando no se envía ninguna cookie.
La lista de exenciones CSRF de RPC no exime a este endpoint de la validación de Origin.

El transporte HTTP de Node rechaza cuerpos de solicitud declarados o transmitidos por flujo que superen
`maxRequestSize` con un HTTP 413 antes de invocar un servicio. El rechazo no debe escapar
de la devolución de llamada de solicitud de Node ni terminar el servidor. Una desconexión del cliente también cancela
un flujo de respuesta pendiente, incluso cuando la respuesta queda lista después de que la
conexión ya se haya cerrado.

El verificador de credenciales puede resolver una sesión opaca contra una base de datos; no se requiere un JWT.
Desactiva la caché de tokens de autenticación si la revocación de roles o sesiones
debe surtir efecto en la misma solicitud siguiente y no existe un protocolo explícito de invalidación
de caché. Las transiciones de estado sensibles deben volver a comprobar la propiedad de la sesión dentro de
la misma transacción que modifica la credencial.

`issueTokens` y `clearTokens` publican cookies a través del ámbito nativo de la solicitud.
Nunca aceptes metadatos de emisión de tokens ni `authContext` desde un cliente. El transporte HTTP
reconstruye la autoridad a partir de la credencial verificada. Un servicio que utilice
`withAuthRLSContext` puede leer el ámbito actual del servidor mediante
`getCurrentRLSAuthContext()`; las invocaciones anónimas deben recibir su propio ámbito vacío
en lugar de heredar un actor envolvente.

## Fallo de verificación frente a fallo del servicio {#verification-failure-versus-service-failure}

Una credencial rechazada y un verificador de credenciales no disponible tienen significados
distintos. Devuelve el resultado habitual de credencial no válida para un token que el
verificador haya comprobado y rechazado correctamente. Lanza `AuthenticationUnavailableError`
ante un fallo de base de datos, de proveedor de identidad o de infraestructura de verificación equivalente.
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
`authentication_unavailable`; no ejecuta un manejador anónimo ni borra las
cookies. Esta distinción se conserva en solicitudes individuales y en lotes tanto secuenciales
como paralelos. Permite que un editor conserve su borrador durante una interrupción sin
otorgar autoridad a partir de una identidad almacenada en caché en el navegador. La respuesta pública omite el
error subyacente de la base de datos o del proveedor.

## Semántica de fallos {#failure-semantics}

La ruta de aplicación de políticas de Netron lanza un `TitanError` simple que incluye un
**código** de error (no las subclases `AuthError`/`PermissionError`):

| Fallo                              | Excepción lanzada                            | Código / Estado              |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Sin credenciales                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token no válido                    | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticado pero política denegada | `TitanError`                                 | `FORBIDDEN` / 403            |

Discrimina por el **código**, no por la clase — por ejemplo,
`err.code === ErrorCode.UNAUTHORIZED` frente a `ErrorCode.FORBIDDEN` (o el
estado HTTP 401/403). Las clases `AuthError` / `PermissionError` sí
existen en el módulo de errores (ambas extienden `HttpError`, que extiende
`TitanError`), pero la capa de autenticación no las instancia, por lo que
`instanceof AuthError` no coincidirá con un error de autenticación lanzado.

## Antipatrones {#anti-patterns}

- **Comprobaciones de autenticación en el cuerpo de los métodos.** Desvirtúa el marco de políticas.
  Usa `@Auth(...)`. Las comprobaciones en línea duplican la política y se desvían
  del resto de la base de código.
- **Un único superámbito (`'admin'`).** Un modelo plano de ámbitos colapsa
  al crecer. Prefiere ámbitos jerárquicos (`orders:*`,
  `orders:read`, `orders:write`) para poder conceder el mínimo privilegio.
- **La autenticación como única comprobación.** La autenticación indica *quién* puede llamar. No
  indica *si la entrada es válida* ni *si el recurso está
  en el estado correcto*. Combínala con `@Validate` y con comprobaciones de dominio.
