---
sidebar_position: 7
id: "de/frontend/netron/auth"
slug: "/de/docs/frontend/netron/auth"
title: "Auth-Client"
description: "AuthenticationClient — Token-Speicherung, automatische Aktualisierung, Cross-Tab-Synchronisierung und Inaktivitäts-Timeout."
locale: "de"
canonicalId: "frontend/netron/auth"
canonicalSha256: "1c0630992bb156ca"
---

# Auth-Client {#auth-client}

:::info
Für das frameworkweite Autorisierungsmodell (Berechtigungs-Strings,
ABAC, RLS-Bridge) beginnen Sie bei [Authentifizierung & Autorisierung](../../auth/index.md).
Diese Seite ist die Referenz für den browserseitigen **Token-Lebenszyklus**.
:::

`AuthenticationClient` (aus `@omnitron-dev/netron-browser`)
verwaltet den browserseitigen Authentifizierungszustand: wo das Token gespeichert wird,
wann es aktualisiert wird, wie An- und Abmeldungen über Tabs hinweg propagiert werden und
wann bei Inaktivität ein Sitzungs-Timeout greift.

Sie binden ihn an einen Transport-Client (HTTP oder WebSocket) an, sodass jeder
RPC-Aufruf das Token mitführt und bei einem 401 automatisch eine Aktualisierung ausgelöst wird.
In React-Anwendungen wird er üblicherweise vom [`AuthProvider`](./react.md#authentication)
von netron-react umschlossen – der Client funktioniert aber auch eigenständig.

Verifiziert gegen `packages/netron-browser/src/auth/`.

## Einbindung {#wiring}

Übergeben Sie einen `AuthenticationClient` an den Transport-Client. Der
Client hängt das Token an jede Anfrage an, und die integrierte Middleware
`auth-error-handler` aktualisiert das Token und wiederholt die Anfrage bei einem 401:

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

> `AuthenticationClient` ist die tatsächliche Klasse – es gibt keinen
> `AuthManager`, kein `setTokens` und kein `clear()`. Verwenden Sie `setAuth()` /
> `clearAuth()` / `logout()` sowie `getToken()`.

## Konstruktor-Optionen {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` – alle Felder sind optional:

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `storage` | `new MemoryTokenStorage()` | Eine `TokenStorage`-Instanz (siehe unten). **Secure-by-default** – Arbeitsspeicher statt `localStorage`. |
| `storageKey` | `'netron_auth_token'` | Komfort-Option: Wenn `storage` weggelassen wird, aber `storageKey` gesetzt ist, wird ein `LocalTokenStorage(storageKey)` erstellt |
| `autoRefresh` | `true` | Eine Aktualisierung vor dem Ablauf planen |
| `refreshThreshold` | `5 * 60_000` | So viele ms vor `expiresAt` aktualisieren |
| `autoAttach` | `true` | Das Token an ausgehende Anfragen anhängen |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatische Abmeldung bei Inaktivität |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | An- und Abmeldung über Tabs hinweg synchronisieren |
| `transport` | — | Eine Token-Transportstrategie (Bearer / Cookie / Hybrid – siehe unten) |

## Speicher-Backends {#storage-backends}

`storage` erwartet eine `TokenStorage`-**Instanz** (keinen String).
Vier Implementierungen werden von `@omnitron-dev/netron-browser` mitgeliefert:

| Klasse | Überdauert | Anwendungsfall |
| ------ | ---------- | -------------- |
| `MemoryTokenStorage` | nichts (Reload löscht Daten) | **Standard.** Höchste Sicherheit; erneute Authentifizierung bei Reload erforderlich |
| `LocalTokenStorage(key?)` | Tab-Schließen + Reload | Langlebige Sitzungen; die meisten Anwendungen |
| `SessionTokenStorage(key?)` | Tab-Schließen (pro Tab) | „Angemeldet bleiben“ deaktiviert |
| `NoopTokenStorage` | — | Cookie-Modus – der Browser hält ein HttpOnly-Cookie, clientseitig wird nichts gespeichert |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Das Interface `TokenStorage` umfasst `getToken() / setToken() /
removeToken() / hasToken()` sowie generisches `getValue() / setValue()
/ removeValue()` (der Client persistiert einen serialisierten Kontext
neben dem Token). `LocalTokenStorage` und `SessionTokenStorage` arbeiten nach dem
Best-Effort-Prinzip: Schreibfehler im Speicher (z. B. durch Einschränkungen beim
privaten Surfen oder überschrittenes Speicherlimit) werden stillschweigend abgefangen,
statt einen Fehler zu werfen.

### Token-Transporte (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Wie das Token zum Server gelangt, wird über ein austauschbares
`IClientTokenTransport` (T#176) gesteuert. Übergeben Sie eines davon als `transport`:

| Transport | Sendet | Optionen / Verwendung |
| --------- | ------ | --------------------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>`-Header (+ `?token=` bei WS) | Standard-Bearer-Token-Modell; akzeptiert `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | nichts – setzt `credentials: 'include'`, sodass der Browser das HttpOnly-Cookie sendet | Authentifizierung im Cookie-Modus (mit `NoopTokenStorage` kombinieren); akzeptiert `{ credentials? }` |
| `HybridClientTokenTransport` | beides – Cookie-Credentials + Bearer-Header | Migration / Dual-Modus; akzeptiert `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Einschränkung bei Aktualisierung und Abmeldung im Cookie-Modus"}
In `v0.4.43` leiten die integrierten `fetch()`-Aufrufe von `AuthenticationClient` für
`refreshConfig` und `logoutConfig` das `credentials: 'include'` von `transport`
**nicht** weiter, und `refreshToken()` gibt sofort `{ success: false, error: 'No refresh token available' }`
zurück, wenn clientseitig kein `refreshToken` vorliegt (was bei
`NoopTokenStorage` immer der Fall ist). Führen Sie im HttpOnly-Cookie-Modus
Aktualisierung und Abmeldung über ein explizites `fetch(..., { credentials: 'include' })`
oder einen RPC-Aufruf durch und rufen Sie anschließend `auth.setAuth(result)` / `auth.clearAuth()` auf.
:::

## Token- und Ergebnisstrukturen {#token--result-shapes}

Nach der Authentifizierung übergeben Sie dem Client ein `AuthResult` (die
Struktur, die der Authenticate-Task Ihres Servers zurückgibt):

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

`setAuth(result)` ist ein stiller No-Op, wenn `!result.success || !result.context` gilt;
andernfalls ermittelt die Methode das Access-Token aus `metadata.accessToken` (mit Fallback
auf `metadata.token` und `context.metadata.token`), liest `metadata.refreshToken` aus
und verwendet `context.token.expiresAt` für die proaktive Aktualisierung. Für ein reines Token (ohne
vollständiges Ergebnis) verwenden Sie `setToken(token, context?)`: Die Übergabe eines leeren Strings
ruft `clearAuth()` auf, Aktualisierungen für denselben Benutzer behalten das vorhandene `refreshToken`
und die `sessionId` bei, und ein Benutzerwechsel oder ein opakes Token verwirft das vorherige
`refreshToken` und rotiert die `sessionId`.

## Ablauf der automatischen Aktualisierung {#auto-refresh-flow}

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

Die proaktive Aktualisierung (`autoRefresh` + `refreshThreshold`) fängt Zeitabweichungen
und langsame Netzwerke ab; die reaktive Middleware `auth-error-handler`
deckt Aktualisierungen ab, die während einer laufenden Anfrage ausgelöst werden.

### Deduplizierung gleichzeitiger Anfragen und Sitzungsisolation {#concurrent-request-deduplication}

`refreshToken()` führt gleichzeitige Aufrufe nur dann zusammen, wenn sie sich **dasselbe
Refresh-Token** teilen. Wenn während einer laufenden Aktualisierung eine Abmeldung, ein Sitzungswechsel
(`setAuth` / `clearAuth`) oder eine Token-Änderung erfolgt, bricht `AuthenticationClient`
den überholten `fetch`-Aufruf ab und löst die Aufrufer der alten Aktualisierung mit
`{ success: false, error: 'Token refresh superseded' }` auf.

Jeder Sitzungsübergang inkrementiert `auth.getSessionRevision()` (reguläre
Aktualisierungen für denselben Benutzer halten die Revision stabil). `HttpClient`, `WebSocketClient`
und `createAuthErrorMiddleware` erfassen `auth:revision`, bevor sie eine
Anfrage absenden: Ändert sich die Sitzung vor dem Senden, wird der Aufruf mit einem
`AbortError` (`'Session changed'`) abgebrochen, und ein veraltetes `401` aus einer früheren Sitzung
löscht niemals eine neuere Sitzung und wiederholt auch keine Anfrage in ihr.

### Änderungen am Auth-Scope beobachten (`watchAuthScope`) {#watching-auth-scope-changes}

Verwenden Sie `watchAuthScope(auth, onChange)` (exportiert aus
`@omnitron-dev/netron-browser`), um den Anwendungs- oder Cache-Zustand zu leeren, wenn sich die
effektive Identität oder der Berechtigungsumfang ändert, ohne bei routinemäßigen Token-Aktualisierungen
im selben Scope zurückzusetzen:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` abonniert `'authenticated'`, `'unauthenticated'` und
`'cross-tab-sync'`, vergleicht `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` und löst konservativ bei
opaken Tokens (fehlende `sessionId` oder `userId`) oder nicht-leerem `context.metadata` aus.
`NetronReactClient` und `MultiBackendClient` binden `watchAuthScope` automatisch ein.

## Cross-Tab-Synchronisierung {#cross-tab-sync}

Mit `crossTabSync: { enabled: true }` werden An- und Abmeldungen in einem
Tab über das `storage`-Ereignis an andere Tabs propagiert (der
Client schreibt hierzu einen Datensatz in `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` schalten dies zur
Laufzeit um.) Bei einem Cross-Tab-Sync-Ereignis setzt der empfangende Tab seinen lokalen Zustand auf
nicht authentifiziert zurück, bevor er aus dem Speicher wiederherstellt, und setzt den Inaktivitäts-Timer zurück.
Die Cross-Tab-Auth-Synchronisierung nutzt `storage`-Ereignisse; die separate Multi-Tab-WebSocket-Funktion
zur Leader-Election steht damit nicht in Zusammenhang.

## Inaktivitäts-Timeout {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Läuft das Timeout ab, emittiert der Client `'inactivity'`, ruft
`onInactivity` auf (sofern angegeben) und führt dann `clearAuth()` aus. Abonnieren Sie das Ereignis, um
in Ihrer Anwendung darauf zu reagieren:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Ereignis-Abonnements {#event-subscriptions}

Abonnieren Sie mit `on(event, handler)` und melden Sie sich mit
`off(event, handler)` wieder ab. Die sechs Ereignistypen:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React-Integration {#react-integration}

Der `AuthProvider` von netron-react umschließt den Auth-Lebenszyklus und
stellt `useAuth()` bereit. Die Anmeldung läuft über den `onLogin`-Handler des
Providers; Komponenten rufen `login` / `logout` auf (siehe den
[Auth-Abschnitt für netron-react](./react.md#authentication) für die
vollständige Provider-API):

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

`useAuth()` gibt `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }` zurück.

Übergeben Sie einen vorhandenen `AuthenticationClient` über das `client`-Prop von `AuthProvider`, wenn
Sie die Authentifizierung mit `NetronReactClient` teilen oder
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
oder `crossTabSync` konfigurieren möchten (`AuthConfig` leitet nur `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` und `logoutEndpoint` weiter).
`AuthProvider` akzeptiert außerdem die Callbacks `onAuthenticated`, `onLogout` und `onError`.
Zu den begleitenden Exporten aus `@omnitron-dev/netron-react/auth` gehören
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` und `<Hide>`.

### Route-Guards {#route-guards}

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

`<AuthGuard>` rendert seine Kinder im authentifizierten Zustand, andernfalls seinen `fallback`- oder
`loading`-Zustand, und akzeptiert zudem integrierte RBAC-/benutzerdefinierte Props (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` bildet
das Gegenstück. `<RoleGuard role="…">` und `<PermissionGuard permission="…">`
stellen dedizierte RBAC-Gates bereit. Beachten Sie, dass `redirectTo` bei `AuthGuard` und
`GuestGuard` über `window.location.href = redirectTo` navigiert (ein vollständiger
Seiten-Reload statt einer SPA-Router-Navigation).

### Rollenbasierte Inhalte {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` prüft die `roles` des Kontexts; `hasAnyRole(roles)`
und `hasAllRoles(roles)` decken die Array-Fälle ab.

## Anmeldeablauf mit 2FA {#sign-in-flow-with-2fa}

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

Der zweistufige Ablauf hält das 2FA-Eingabefeld aus dem Passwortformular heraus,
bis es benötigt wird. (Verwenden Sie in React bevorzugt `useAuth().login(values)` –
dies führt das `onLogin` des Providers aus und ruft `setAuth` für Sie auf.)

## Anmeldeablauf mit WebAuthn / Passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Für den Client spielt die Quelle keine Rolle – `setAuth` speichert das
Ergebnis unabhängig von der Methode auf dieselbe Weise.

## Programmatischer Token-Zugriff (Fortgeschritten) {#programmatic-token-access-advanced}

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

Verwenden Sie `auth.setRefreshToken(token, expiresAt?)`, um ein Refresh-Token
direkt zu aktualisieren, und rufen Sie `auth.destroy()` auf, wenn Sie eine Client-Instanz freigeben, um
deren `window`-Speicher-/Aktivitäts-Listener und Timer zu entfernen. Nützlich für direkte `fetch`-Aufrufe
außerhalb des RPC-Clients (Datei-Uploads, Drittanbieter-SDKs) – führen Sie
`getAuthHeaders()` und `getRequestCredentials()` in Ihrer Anfrage zusammen.

## Benutzerdefinierte Aktualisierung {#custom-refresh}

`refreshConfig` formt die Aktualisierungsanfrage – verwenden Sie `buildBody` /
`headers` / `method`, wenn die Aktualisierung kein einfaches
`POST { refreshToken }` ist:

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

## Sicherheitsaspekte {#security-considerations}

- **Standardspeicher ist der Arbeitsspeicher** – Secure-by-default. Wechseln Sie nur zu
  `LocalTokenStorage`, wenn Sie Persistenz über Reloads hinweg benötigen,
  und seien Sie sich bewusst, dass Tokens in `localStorage` für jedes
  Skript auf demselben Origin erreichbar sind (XSS = Token-Kompromittierung).
- **HttpOnly-Cookies** sind immun gegen XSS, benötigen aber einen CSRF-Schutz
  – verwenden Sie `CookieClientTokenTransport` + `NoopTokenStorage`
  und die `csrf`-Middleware (`createCsrfMiddleware`). Entscheiden Sie sich für ein
  Modell und bleiben Sie dabei.
- **Protokollieren Sie keine Tokens.** Auch nicht auf `debug`-Level.
- **Inaktivitäts-Timeout** ist für gemeinsam genutzte oder öffentliche Computer wichtig –
  Standard ist 30 Min.; halten Sie diesen Wert für Admin-Oberflächen kurz.
- **Hooks für die Token-Rotation** (`auth.on('token-refreshed', …)`) können
  Sitzungsrotationen in einem Sicherheits-Dashboard sichtbar machen.

## Best Practices {#best-practices}

- **Ein `AuthenticationClient` pro App**, verdrahtet, bevor RPC-Aufrufe ausgelöst werden.
- **An den Transport anbinden** (`new HttpClient({ url, auth })`), damit Tokens automatisch mitfließen; fügen Sie `createAuthErrorMiddleware` für einen Refresh bei 401 hinzu.
- **Ein echtes `expiresAt` verwenden** (über `context.token.expiresAt` des Ergebnisses), damit `autoRefresh` proaktiv ausgelöst wird statt mit einer fehlgeschlagenen Anfrage pro Zyklus.
- **`crossTabSync: { enabled: true }`**, sofern Sie keinen konkreten Grund haben, darauf zu verzichten.

## Anti-Patterns {#anti-patterns}

- **Tokens sowohl in Cookies als auch im localStorage speichern.** Entscheiden Sie sich für ein Transportmodell; gemischte Ansätze verursachen Fehler beim Aktualisieren oder Löschen.
- **Auf `AuthManager` / `setTokens` zurückgreifen.** Diese existieren nicht — es sind `AuthenticationClient` + `setAuth` / `clearAuth`.

## Siehe auch {#see-also}

- [Authentifizierung mit netron-react](./react.md#authentication) — der React-Provider + Guards
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Authentifizierung im Cookie-Modus](../../auth/index.md) — das Cookie-Modell für geschlossene Plattformen
