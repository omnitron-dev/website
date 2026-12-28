---
sidebar_position: 7
id: "de/frontend/netron/auth"
slug: "/de/docs/frontend/netron/auth"
title: "Auth-Client"
description: "AuthenticationClient — Token-Speicherung, automatische Aktualisierung, Cross-Tab-Synchronisierung und Inaktivitäts-Timeout."
locale: "de"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Auth-Client {#auth-client}

:::info
Für das frameworkweite Autorisierungsmodell (Berechtigungs-Strings,
ABAC, RLS-Bridge) beginnen Sie bei [Authentifizierung & Autorisierung](../../auth/index.md).
Diese Seite ist die Referenz für den browserseitigen **Token-Lebenszyklus**.
:::

`AuthenticationClient` (aus `@omnitron-dev/netron-browser`)
verwaltet den browserseitigen Authentifizierungsstatus: wo das Token gespeichert wird,
wann es aktualisiert wird, wie An- und Abmeldungen über Tabs hinweg propagiert werden und
wann eine inaktive Session abläuft.

Sie binden ihn an einen Transport-Client (HTTP oder WebSocket) an, sodass jeder
RPC-Aufruf das Token mitführt und bei einem 401-Fehler automatisch eine Aktualisierung ausgelöst wird.
In React-Anwendungen wird er in der Regel vom [`AuthProvider`](./react.md#authentication) von netron-react gekapselt — der Client funktioniert jedoch auch eigenständig.

Verifiziert gegen `packages/netron-browser/src/auth/`.

## Anbindung {#wiring}

Übergeben Sie einen `AuthenticationClient` an den Transport-Client. Der
Client hängt das Token an jede Anfrage an, und die integrierte
`auth-error-handler`-Middleware aktualisiert das Token und wiederholt die Anfrage bei 401:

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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` ist die tatsächliche Klasse — es gibt keinen
> `AuthManager`, kein `setTokens` und kein `clear()`. Verwenden Sie `setAuth()` /
> `clearAuth()` / `logout()` und `getToken()`.

## Konstruktor-Optionen {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — alle Felder sind optional:

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `storage` | `new MemoryTokenStorage()` | Eine `TokenStorage`-Instanz (siehe unten). **Secure-by-default** — Arbeitsspeicher, nicht `localStorage`. |
| `storageKey` | `'netron_auth_token'` | Komfortoption: Wenn `storage` weggelassen wird, aber `storageKey` gesetzt ist, wird ein `LocalTokenStorage(storageKey)` erstellt |
| `autoRefresh` | `true` | Aktualisierung vor Ablauf planen |
| `refreshThreshold` | `5 * 60_000` | So viele ms vor `expiresAt` aktualisieren |
| `autoAttach` | `true` | Token automatisch an ausgehende Anfragen anhängen |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatische Abmeldung bei Inaktivität |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | An-/Abmeldung über Tabs hinweg synchronisieren |
| `transport` | — | Eine Token-Transportstrategie (Bearer / Cookie / Hybrid — siehe unten) |

## Speicher-Backends {#storage-backends}

`storage` erwartet eine `TokenStorage`-**Instanz** (keinen String).
Vier Implementierungen werden von `@omnitron-dev/netron-browser` mitgeliefert:

| Klasse | Überdauert | Anwendungsfall |
| ------ | ---------- | -------------- |
| `MemoryTokenStorage` | nichts (Reload löscht Daten) | **Standard.** Höchste Sicherheit; erneute Authentifizierung bei Seiten-Reload |
| `LocalTokenStorage(key?)` | Tab-Schließen + Reload | Langlebige Sessions; die meisten Anwendungen |
| `SessionTokenStorage(key?)` | Tab-Schließen (pro Tab) | „Angemeldet bleiben“ deaktiviert |
| `NoopTokenStorage` | — | Cookie-Modus — der Browser hält ein HttpOnly-Cookie, clientseitig wird nichts gespeichert |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Das `TokenStorage`-Interface besteht aus `getToken() / setToken() /
removeToken() / hasToken()` sowie den generischen Methoden `getValue() / setValue()
/ removeValue()` (der Client persistiert neben dem Token einen serialisierten Kontext).

### Token-Transports (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Wie das Token den Server erreicht, wird über ein austauschbares
`IClientTokenTransport` (T#176) gesteuert. Übergeben Sie eines als `transport`:

| Transport | Sendet | Verwendung |
| --------- | ------ | ---------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>`-Header (+ `?token=` bei WS) | Standardmäßiges Bearer-Token-Modell |
| `CookieClientTokenTransport` | nichts — setzt `credentials: 'include'`, sodass der Browser das HttpOnly-Cookie mitsendet | Authentifizierung im Cookie-Modus (kombiniert mit `NoopTokenStorage`) |
| `HybridClientTokenTransport` | beides — Cookie-Credentials + Bearer-Header | Migration / Dual-Modus |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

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

`setAuth(result)` liest das Access-Token aus
`metadata.accessToken` sowie das Refresh-Token aus
`metadata.refreshToken` und nutzt `context.token.expiresAt` für die
proaktive Aktualisierung. Für ein reines Token (ohne vollständiges Ergebnis) verwenden Sie
`setToken(token, context?)`; der Aufruf von `setToken` verwirft ein zuvor vorhandenes Refresh-Token
und rotiert `sessionId`, wenn sich der Benutzer oder das opake Token ändert.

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

Die proaktive Aktualisierung (`autoRefresh` + `refreshThreshold`) fängt Zeitabweichungen (Clock Skew)
und langsame Netzwerke ab; die reaktive `auth-error-handler`-Middleware
fängt Fälle ab, in denen die Aktualisierung mitten während einer laufenden Anfrage ausgelöst wurde.

### Deduplizierung paralleler Anfragen und Session-Isolation {#concurrent-request-deduplication}

`refreshToken()` führt parallele Aufrufe nur dann zusammen, wenn sie dasselbe
**Refresh-Token** teilen. Erfolgt während einer laufenden Aktualisierung ein Logout,
ein Session-Wechsel (`setAuth` / `clearAuth`) oder eine Token-Änderung, bricht
`AuthenticationClient` den überholten `fetch`-Aufruf ab und löst Aufrufer der
alten Aktualisierung mit `{ success: false, error: 'Token refresh superseded' }` auf.

Jeder Session-Übergang inkrementiert `auth.getSessionRevision()` (reguläre
Aktualisierungen für denselben Benutzer lassen die Revision unverändert). `HttpClient`,
`WebSocketClient` und `createAuthErrorMiddleware` erfassen `auth:revision` vor dem
Absenden einer Anfrage: Ändert sich die Session vor dem Senden, wird der Aufruf mit einem
`AbortError` (`'Session changed'`) abgebrochen, und ein veralteter `401`-Fehler aus einer
früheren Session löscht niemals eine neuere Session und wiederholt keine Anfrage in diese hinein.

### Änderungen des Auth-Scopes überwachen (`watchAuthScope`) {#watching-auth-scope-changes}

Verwenden Sie `watchAuthScope(auth, onChange)` (exportiert aus
`@omnitron-dev/netron-browser`), um Anwendungs- oder Cache-Zustände zu leeren, sobald sich die
effektive Identität oder der Berechtigungs-Scope ändert, ohne bei routinemäßigen
Token-Aktualisierungen innerhalb desselben Scopes einen Reset auszulösen:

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

Mit `crossTabSync: { enabled: true }` wird eine An- oder Abmeldung in einem
Tab über das `storage`-Event des Storage-Backends an andere Tabs weitergegeben (der
Client schreibt hierfür einen Eintrag unter `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` schalten die Funktion zur
Laufzeit um.) Bei einem Cross-Tab-Sync-Event setzt der empfangende Tab seinen lokalen Zustand auf
nicht authentifiziert zurück, bevor er ihn aus dem Storage wiederherstellt, und setzt den Inaktivitäts-Timer zurück.
Die Cross-Tab-Auth-Synchronisierung nutzt `storage`-Events; die separate
Multi-Tab-WebSocket-Leader-Election-Funktion steht damit nicht in Zusammenhang.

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
`onInactivity` (sofern angegeben) auf und führt anschließend `clearAuth()` aus. Abonnieren Sie das Event, um
in Ihrer Anwendung darauf zu reagieren:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Event-Abonnements {#event-subscriptions}

Abonnieren Sie Events mit `on(event, handler)` und melden Sie Handler mit
`off(event, handler)` ab. Die sechs Event-Typen:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React-Integration {#react-integration}

Der `AuthProvider` von netron-react kapselt den Auth-Lebenszyklus und
stellt `useAuth()` bereit. Die Anmeldung läuft über den `onLogin`-Handler des
Providers; Komponenten rufen `login` / `logout` auf (siehe den
[Abschnitt zur Authentifizierung in netron-react](./react.md#authentication) für die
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

`useAuth()` gibt `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }` zurück.

### Route-Guards {#route-guards}

```tsx
import { AuthGuard, GuestGuard } from '@omnitron-dev/netron-react/auth';

<Routes>
  <Route element={<GuestGuard redirectTo="/"><AuthLayout /></GuestGuard>}>
    <Route path="/sign-in" element={<SignInPage />} />
  </Route>
  <Route element={<AuthGuard redirectTo="/sign-in"><DashboardLayout /></AuthGuard>}>
    <Route path="/" element={<Dashboard />} />
  </Route>
</Routes>
```

`<AuthGuard>` rendert seine Kindelemente bei erfolgreicher Authentifizierung, andernfalls seinen
`fallback` (und unterstützt optional `redirectTo`); `<GuestGuard>` bildet das Gegenstück.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` steuern den Zugriff
über RBAC.

### Rollenbasierte Inhalte {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` prüft die `roles` im Kontext; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` decken die Array-Varianten ab.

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

Der zweistufige Ablauf hält die 2FA-Eingabe aus dem Passwortformular heraus,
bis sie tatsächlich benötigt wird. (Verwenden Sie in React bevorzugt `useAuth().login(values)` —
dieser Aufruf führt `onLogin` des Providers aus und ruft automatisch `setAuth` für Sie auf.)

## Anmeldeablauf mit WebAuthn / Passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Für den Client spielt die Herkunft keine Rolle — `setAuth` speichert das
Ergebnis unabhängig von der Methode auf exakt dieselbe Weise.

## Programmatischer Token-Zugriff (fortgeschritten) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Nützlich für direkte `fetch`-Aufrufe außerhalb des RPC-Clients (Datei-Uploads,
Drittanbieter-SDKs) — fügen Sie `getAuthHeaders()` einfach in Ihre
Anfrage ein.

## Benutzerdefinierte Aktualisierung {#custom-refresh}

`refreshConfig` konfiguriert die Aktualisierungsanfrage — nutzen Sie `buildBody` /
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

- **Standardspeicher ist der Arbeitsspeicher** — secure-by-default. Wechseln Sie nur dann zu
  `LocalTokenStorage`, wenn Persistenz über Reloads hinweg erforderlich ist,
  und berücksichtigen Sie, dass Tokens im `localStorage` für jedes Skript auf derselben
  Origin zugänglich sind (XSS = Kompromittierung des Tokens).
- **HttpOnly-Cookies** sind immun gegen XSS, benötigen aber CSRF-Schutz —
  verwenden Sie `CookieClientTokenTransport` + `NoopTokenStorage`
  sowie die `csrf`-Middleware (`createCsrfMiddleware`). Entscheiden Sie sich für ein
  Modell und bleiben Sie konsequent dabei.
- **Protokollieren Sie keine Tokens.** Auch nicht auf `debug`-Ebene.
- **Das Inaktivitäts-Timeout** ist auf gemeinsam genutzten oder öffentlichen Rechnern wichtig —
  der Standardwert beträgt 30 Min.; halten Sie ihn für Admin-Oberflächen kurz.
- **Token-Rotations-Hooks** (`auth.on('token-refreshed', …)`) können
  Session-Rotationen in einem Sicherheits-Dashboard sichtbar machen.

## Best Practices {#best-practices}

- **Ein `AuthenticationClient` pro Anwendung**, angebunden bevor irgendwelche
  RPC-Aufrufe abgesetzt werden.
- **An den Transport anbinden** (`new HttpClient({ url, auth })`),
  sodass Tokens automatisch mitgesendet werden; ergänzen Sie `createAuthErrorMiddleware`
  für die Aktualisierung bei 401.
- **Ein echtes `expiresAt` verwenden** (über `context.token.expiresAt` im Ergebnis),
  damit `autoRefresh` proaktiv greift, statt pro Zyklus eine fehlgeschlagene Anfrage zu erzeugen.
- **`crossTabSync: { enabled: true }`**, sofern kein konkreter Grund dagegen spricht.

## Anti-Patterns {#anti-patterns}

- **Tokens gleichzeitig in Cookies und im `localStorage` speichern.** Wählen Sie ein
  einziges Transportmodell; Mischformen führen zu Fehlern bei Aktualisierung und Bereinigung.
- **Nach `AuthManager` / `setTokens` greifen.** Diese existieren nicht —
  verwendet werden `AuthenticationClient` + `setAuth` / `clearAuth`.

## Siehe auch {#see-also}

- [netron-react Auth](./react.md#authentication) — der React-Provider und die Guards
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Authentifizierung im Cookie-Modus](../../auth/index.md) — das Cookie-Modell der geschlossenen Plattform
