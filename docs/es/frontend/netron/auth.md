---
sidebar_position: 7
id: "es/frontend/netron/auth"
slug: "/es/docs/frontend/netron/auth"
title: "Cliente de autenticación"
description: "AuthenticationClient: almacenamiento de tokens, actualización automática, sincronización entre pestañas y tiempo de espera por inactividad."
locale: "es"
canonicalId: "frontend/netron/auth"
canonicalSha256: "1c0630992bb156ca"
---

# Cliente de autenticación {#auth-client}

:::info
Para conocer el modelo de autorización de todo el framework (cadenas de permisos,
ABAC y puente RLS), comienza por [Autenticación y autorización](../../auth/index.md).
Esta página es la referencia del **ciclo de vida del token** en el navegador.
:::

`AuthenticationClient` (de `@omnitron-dev/netron-browser`)
gestiona el estado de autenticación en el navegador: dónde reside el token,
cuándo actualizarlo, cómo propagar el inicio y cierre de sesión entre pestañas y
cuándo cerrar por tiempo de espera una sesión inactiva.

Se adjunta a un cliente de transporte (HTTP o WebSocket) para que cada
llamada RPC incluya el token y se dispare automáticamente una actualización ante un
401. En aplicaciones React suele ir envuelto por el
[`AuthProvider`](./react.md#authentication) de netron-react, pero el cliente
funciona de forma independiente.

Verificado respecto a `packages/netron-browser/src/auth/`.

## Conexión {#wiring}

Pasa una instancia de `AuthenticationClient` al cliente de transporte. El
cliente adjunta el token a cada solicitud y el middleware integrado
`auth-error-handler` actualiza el token y reintenta la solicitud ante un 401:

```typescript
import { HttpClient, MiddlewareStage } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { createAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

const auth = new AuthenticationClient({
  storage:          new LocalTokenStorage('platform:token'),
  autoRefresh:      true,
  refreshThreshold: 5 * 60_000,                 // refresh 5 min before expiry
  refreshConfig:    { endpoint: '/auth/refresh' },
  inactivityConfig: { timeout: 30 * 60_000 },   // 30 min
  crossTabSync:     { enabled: true },
});

const client = new HttpClient({ url: 'https://api.example.com', auth });

// Refresh-then-retry on 401 (and surface 403 / 429) — must run in ERROR stage:
client.use(
  createAuthErrorMiddleware({
    authClient:        auth,
    onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
  }),
  undefined,
  MiddlewareStage.ERROR,
);

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
try {
  await auth.logout(); // POSTs logoutConfig.endpoint if set, then calls clearAuth()
} finally {
  auth.clearAuth();    // guarantees local sign-out if logoutConfig fetch throws or returns !ok
}
```

> `AuthenticationClient` es la clase real: no existen
> `AuthManager`, `setTokens` ni `clear()`. Usa `setAuth()` /
> `clearAuth()` / `logout()` y `getToken()`.

## Opciones del constructor {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — todos los campos son opcionales:

| Opción | Valor predeterminado | Notas |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Una instancia de `TokenStorage` (ver más abajo). **Seguro por defecto**: en memoria, no en localStorage. |
| `storageKey` | `'netron_auth_token'` | Comodidad: si se omite `storage` pero se define `storageKey`, se crea un `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Programa una actualización antes de la expiración |
| `refreshThreshold` | `5 * 60_000` | Actualiza esta cantidad de ms antes de `expiresAt` |
| `autoAttach` | `true` | Adjunta el token a las solicitudes salientes |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Cierre de sesión automático por inactividad |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sincroniza el inicio y cierre de sesión entre pestañas |
| `transport` | — | Una estrategia de transporte de tokens (Bearer / Cookie / Híbrido — ver más abajo) |

## Backends de almacenamiento {#storage-backends}

`storage` recibe una **instancia** de `TokenStorage` (no una cadena de texto).
`@omnitron-dev/netron-browser` incluye cuatro implementaciones:

| Clase | Persiste tras | Caso de uso |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | nada (se borra al recargar) | **Predeterminado.** Máxima seguridad; el usuario vuelve a autenticarse al recargar |
| `LocalTokenStorage(key?)` | cierre de pestaña + recarga | Sesiones de larga duración; la mayoría de las aplicaciones |
| `SessionTokenStorage(key?)` | cierre de pestaña (por pestaña) | «No recordarme» |
| `NoopTokenStorage` | — | Modo cookie: el navegador conserva una cookie HttpOnly y no se almacena nada en el cliente |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

La interfaz `TokenStorage` consta de `getToken() / setToken() /
removeToken() / hasToken()` más los métodos genéricos `getValue() / setValue()
/ removeValue()` (el cliente persiste un contexto serializado
junto al token). `LocalTokenStorage` y `SessionTokenStorage` son
de mejor esfuerzo (*best-effort*): los fallos de escritura en almacenamiento (como restricciones de navegación privada o
cuota excedida) se ignoran silenciosamente en lugar de lanzar una excepción.

### Transportes de tokens (Bearer / Cookie / Híbrido) {#token-transports-bearer--cookie--hybrid}

La forma en que el token llega al servidor se configura mediante una implementación intercambiable de
`IClientTokenTransport` (T#176). Pasa una en la opción `transport`:

| Transporte | Envía | Opciones / Uso |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | Cabecera `Authorization: Bearer <token>` (+ `?token=` en WS) | Modelo predeterminado de token Bearer; acepta `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | nada — establece `credentials: 'include'` para que el navegador envíe la cookie HttpOnly | Autenticación en modo cookie (combinar con `NoopTokenStorage`); acepta `{ credentials? }` |
| `HybridClientTokenTransport` | ambos — credenciales de cookie + cabecera Bearer | Migración / modo dual; acepta `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Advertencia sobre actualización y cierre de sesión en modo cookie"}
En `v0.4.43`, las llamadas `fetch()` integradas de `refreshConfig` y `logoutConfig` de `AuthenticationClient`
**no** reenvían `credentials: 'include'` de `transport`, y
`refreshToken()` devuelve inmediatamente `{ success: false, error: 'No refresh token available' }`
cuando no hay un `refreshToken` almacenado en el cliente (lo que siempre ocurre con
`NoopTokenStorage`). En modo de cookies HttpOnly, realiza la actualización y el cierre de sesión mediante
una llamada explícita `fetch(..., { credentials: 'include' })` o una llamada RPC, y después invoca
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Formatos de tokens y resultados {#token--result-shapes}

Tras autenticarte, entregas al cliente un `AuthResult` (la
estructura que devuelve la tarea de autenticación de tu servidor):

```typescript
interface AuthResult {
  success:   boolean;
  context?:  AuthContext;            // user identity + roles/permissions
  error?:    string;
  metadata?: Record<string, any>;    // tokens live here: { accessToken, refreshToken, refreshTokenExpiresAt }
}

interface AuthContext {
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];
  token?:       { type: 'bearer' | 'mac' | 'custom'; expiresAt?: Date; issuer?: string; audience?: string[] };
  metadata?:    Record<string, any>;
}
```

`setAuth(result)` es una operación nula silenciosa si `!result.success || !result.context`;
en caso contrario, resuelve el token de acceso desde `metadata.accessToken` (recurriendo
a `metadata.token` y `context.metadata.token`), lee `metadata.refreshToken`
y usa `context.token.expiresAt` para la actualización proactiva. Para un token simple (sin
un resultado completo), usa `setToken(token, context?)`: pasar una cadena vacía llama a
`clearAuth()`, las actualizaciones del mismo usuario preservan el `refreshToken` y el
`sessionId` existentes, y cambiar de usuario o usar un token opaco descarta el
`refreshToken` anterior y rota `sessionId`.

## Flujo de actualización automática {#auto-refresh-flow}

```mermaid
sequenceDiagram
  participant App
  participant MW as auth-error-handler
  participant Auth as AuthenticationClient
  participant Server

  App->>Auth: getAuthHeaders()  (attached to every call)
  Note over Auth: a timer fires refreshToken() ~refreshThreshold before expiry
  Auth->>Server: POST refreshConfig.endpoint(refreshToken)
  Server-->>Auth: AuthResult { metadata.accessToken' }
  Auth->>Auth: setAuth(...)  → emits 'token-refreshed'
  App->>Server: invoke with Authorization
  alt 401 from server
    Server--xMW: 401 Unauthorized
    MW->>Auth: refreshToken()
    Auth->>Server: POST refreshConfig.endpoint
    Server-->>Auth: AuthResult { accessToken' }
    MW->>Server: retry invoke
    Server-->>App: 200
  else 200
    Server-->>App: result
  end
```

La actualización proactiva (`autoRefresh` + `refreshThreshold`) cubre el desfase de reloj
y las redes lentas; el middleware reactivo `auth-error-handler`
cubre una actualización que se haya disparado a mitad de una solicitud.

### Deduplicación de solicitudes concurrentes y aislamiento de sesiones {#concurrent-request-deduplication}

`refreshToken()` agrupa las llamadas concurrentes solo cuando comparten el **mismo
token de actualización**. Si se produce un cierre de sesión, un reemplazo de sesión (`setAuth` / `clearAuth`) o un
cambio de token mientras una actualización está en curso, `AuthenticationClient` cancela
el `fetch` sustituido y resuelve a quienes llamaron a la actualización anterior con
`{ success: false, error: 'Token refresh superseded' }`.

Cada transición de sesión incrementa `auth.getSessionRevision()` (las actualizaciones ordinarias
del mismo usuario mantienen la revisión estable). `HttpClient`, `WebSocketClient`
y `createAuthErrorMiddleware` capturan `auth:revision` antes de despachar una
solicitud: si la sesión cambia antes del envío, la llamada se cancela con un
`AbortError` (`'Session changed'`), y un `401` obsoleto de una sesión previa
nunca limpia ni reintenta sobre una sesión más reciente.

### Observación de cambios en el alcance de autenticación (`watchAuthScope`) {#watching-auth-scope-changes}

Usa `watchAuthScope(auth, onChange)` (exportado desde
`@omnitron-dev/netron-browser`) para limpiar el estado de la aplicación o la caché cuando cambie la
identidad efectiva o el alcance de permisos, sin reiniciar en actualizaciones rutinarias
de token dentro del mismo alcance:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` se suscribe a `'authenticated'`, `'unauthenticated'` y
`'cross-tab-sync'`, compara `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` y se dispara de forma conservadora ante
tokens opacos (sin `sessionId` o `userId`) o `context.metadata` no vacío.
`NetronReactClient` y `MultiBackendClient` conectan `watchAuthScope` automáticamente.

## Sincronización entre pestañas {#cross-tab-sync}

Con `crossTabSync: { enabled: true }`, el inicio y cierre de sesión en una
pestaña se propagan a las demás mediante el evento `storage` del navegador (el
cliente escribe un registro en `crossTabSync.syncKey`):

```mermaid
sequenceDiagram
  participant Tab1
  participant LS as localStorage (storage event)
  participant Tab2

  Tab1->>Tab1: setAuth(...)
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: re-read state → emit 'cross-tab-sync'

  Note over Tab1: user signs out
  Tab1->>Tab1: clearAuth()
  Tab1->>LS: write syncKey record
  LS-->>Tab2: 'storage' event
  Tab2->>Tab2: clear local state
```

(`enableCrossTabSync()` / `disableCrossTabSync()` la activan o desactivan en
tiempo de ejecución). Ante un evento de sincronización entre pestañas, la pestaña receptora restablece su estado local a
no autenticado antes de restaurarlo desde el almacenamiento y reinicia el temporizador de inactividad.
La sincronización de autenticación entre pestañas usa eventos `storage`; la función independiente de
elección de líder WebSocket multipestaña no está relacionada.

## Tiempo de espera por inactividad {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Cuando vence el tiempo de espera, el cliente emite `'inactivity'`, llama a
`onInactivity` (si se proporcionó) y luego a `clearAuth()`. Suscríbete para reaccionar
en tu aplicación:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Suscripciones a eventos {#event-subscriptions}

Suscríbete con `on(event, handler)` y cancela la suscripción con
`off(event, handler)`. Los seis tipos de evento son:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Integración con React {#react-integration}

`AuthProvider` de netron-react envuelve el ciclo de vida de autenticación y
expone `useAuth()`. El inicio de sesión se ejecuta a través del manejador
`onLogin` del proveedor; los componentes llaman a `login` / `logout` (consulta la
[sección de autenticación de netron-react](./react.md#authentication) para ver la
API completa del proveedor):

```tsx
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

<AuthProvider
  config={{ refreshEndpoint: '/auth/refresh', storage: 'local', autoRefresh: true }}
  onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
>
  <Outlet />
</AuthProvider>

function UserMenu() {
  const { user, isAuthenticated, login, logout } = useAuth();

  if (!isAuthenticated) {
    return <Button onClick={() => login(credentials)}>Sign in</Button>;
  }
  return (
    <Menu>
      <MenuItem disabled>{user?.id}</MenuItem>
      <MenuDivider />
      <MenuItem onClick={() => logout()}>Sign out</MenuItem>
    </Menu>
  );
}
```

`useAuth()` devuelve `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Pasa una instancia existente de `AuthenticationClient` mediante la prop `client` de `AuthProvider` cuando
compartas la autenticación con `NetronReactClient` o cuando configures
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
o `crossTabSync` (`AuthConfig` solo reenvía `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` y `logoutEndpoint`).
`AuthProvider` también acepta los callbacks `onAuthenticated`, `onLogout` y `onError`.
Las exportaciones complementarias de `@omnitron-dev/netron-react/auth` incluyen
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` y `<Hide>`.

### Guardias de rutas {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthCenteredLayout><Outlet /></AuthCenteredLayout></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` renderiza sus hijos cuando el usuario está autenticado, o bien su estado `fallback` o
`loading`, y también acepta props integradas de RBAC/personalizadas (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` es
lo opuesto. `<RoleGuard role="…">` y `<PermissionGuard permission="…">`
proporcionan puertas RBAC dedicadas. Ten en cuenta que `redirectTo` en `AuthGuard` y
`GuestGuard` navega mediante `window.location.href = redirectTo` (una recarga completa de
página en lugar de una navegación mediante enrutador SPA).

### Contenido restringido por rol {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` comprueba el campo `roles` del contexto; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` cubren los casos con arreglos.

## Flujo de inicio de sesión con 2FA {#sign-in-flow-with-2fa}

```tsx
async function handleSignIn(values: { email: string; password: string; totpCode?: string }) {
  try {
    const result = await client.invoke('auth', 'signIn', [values]);   // returns AuthResult

    if (result.metadata?.requires2fa) {
      setPendingMfa(true);                  // show 2FA input, call signIn again with totpCode
      return;
    }

    auth.setAuth(result);                   // stores token + context, emits 'authenticated'
    navigate('/');
  } catch (e) {
    form.setError('root', { message: (e as Error).message });
  }
}
```

El flujo en dos pasos mantiene el campo de 2FA fuera del formulario de contraseña
hasta que sea necesario. (A través de React, prefiere `useAuth().login(values)`:
ejecuta el `onLogin` del proveedor y llama a `setAuth` por ti).

## Flujo de inicio de sesión con WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Al cliente no le importa el origen: `setAuth` almacena el
resultado de la misma manera sin importar el método.

## Acceso programático a tokens (avanzado) {#programmatic-token-access-advanced}

```typescript
const state    = auth.getState();              // full AuthState snapshot
const token    = auth.getToken();              // string | undefined (synchronous)
const refresh  = auth.getRefreshToken();       // string | undefined
const isAuth   = auth.isAuthenticated();
const expired  = auth.isTokenExpired();        // plus isRefreshTokenExpired(), needsRefresh()
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
const creds    = auth.getRequestCredentials(); // fetch RequestCredentials from transport
const transport = auth.getTransport();         // configured IClientTokenTransport
```

Usa `auth.setRefreshToken(token, expiresAt?)` para actualizar un token de actualización
directamente, y llama a `auth.destroy()` al desechar una instancia del cliente para desconectar
sus listeners de almacenamiento/actividad en `window` y sus temporizadores. Es útil para llamadas `fetch`
directas fuera del cliente RPC (subidas de archivos, SDKs de terceros): combina
`getAuthHeaders()` y `getRequestCredentials()` en tu solicitud.

## Actualización personalizada {#custom-refresh}

`refreshConfig` da forma a la solicitud de actualización — usa `buildBody` /
`headers` / `method` cuando la actualización no sea un simple
`POST { refreshToken }`:

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => ({ refreshToken }), // plain object; AuthenticationClient serializes to JSON
  },
});
```

## Consideraciones de seguridad {#security-considerations}

- **El almacenamiento predeterminado es en memoria** — seguro por defecto. Elige
  `LocalTokenStorage` solo cuando necesites persistencia entre
  recargas, y ten en cuenta que los tokens en `localStorage` son accesibles
  para cualquier script en el origen (XSS = compromiso del token).
- **Las cookies HttpOnly** son inmunes a XSS, pero necesitan protección
  CSRF: usa `CookieClientTokenTransport` + `NoopTokenStorage`
  y el middleware `csrf` (`createCsrfMiddleware`). Elige un
  modelo y mantente en él.
- **No registres tokens en logs.** Ni siquiera a nivel `debug`.
- **El tiempo de espera por inactividad** importa en equipos compartidos o públicos:
  el valor predeterminado es de 30 min; mantenlo corto en interfaces administrativas.
- **Los hooks de rotación de tokens** (`auth.on('token-refreshed', …)`) permiten
  reflejar la rotación de sesiones en un panel de seguridad.

## Buenas prácticas {#best-practices}

- **Un `AuthenticationClient` por aplicación**, conectado antes de que
  se dispare cualquier llamada RPC.
- **Adjúntalo al transporte** (`new HttpClient({ url, auth })`)
  para que los tokens fluyan automáticamente; añade `createAuthErrorMiddleware`
  para renovar ante un error 401.
- **Usa un `expiresAt` real** (mediante `context.token.expiresAt`
  del resultado) para que `autoRefresh` se active de forma proactiva
  en lugar de producir una petición fallida por ciclo.
- **`crossTabSync: { enabled: true }`** a menos que tengas una
  razón específica para no hacerlo.

## Antipatrones {#anti-patterns}

- **Almacenar tokens tanto en cookies como en localStorage.** Elige un
  modelo de transporte; los enfoques mixtos provocan errores de renovación y limpieza.
- **Intentar usar `AuthManager` / `setTokens`.** Esos no
  existen — se utiliza `AuthenticationClient` + `setAuth` / `clearAuth`.

## Véase también {#see-also}

- [Autenticación con netron-react](./react.md#authentication) — el proveedor de React + guardas
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autenticación en modo cookie](../../auth/index.md) — el modelo de cookies para plataforma cerrada
