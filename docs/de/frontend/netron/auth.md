---
sidebar_position: 7
id: "de/frontend/netron/auth"
slug: "/de/docs/frontend/netron/auth"
title: "Authentifizierungs-Client"
description: "AuthenticationClient — Token-Speicherung, Auto-Refresh, Tab-übergreifende Synchronisierung und Inaktivitäts-Timeout."
locale: "de"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Authentifizierungs-Client {#auth-client}

:::info
Für das frameworkweite Autorisierungsmodell (Berechtigungs-Strings,
ABAC, RLS-Bridge) beginnen Sie bei [Authentifizierung & Autorisierung](../../auth/index.md).
Diese Seite ist die Referenz für den browserseitigen **Token-Lebenszyklus**.
:::

`AuthenticationClient` (aus `@omnitron-dev/netron-browser`)
verwaltet den browserseitigen Authentifizierungsstatus: wo das Token gespeichert wird,
wann es aktualisiert wird, wie An- und Abmeldungen über Tabs hinweg synchronisiert werden und
wann eine inaktive Sitzung abläuft.

Sie binden ihn an einen Transport-Client (HTTP oder WebSocket), sodass jeder
RPC-Aufruf das Token mitführt und bei 401 automatisch ein Refresh ausgelöst wird.
In React-Apps wird er üblicherweise vom [`AuthProvider`](./react.md#authentication) aus netron-react
umschlossen – der Client funktioniert aber auch eigenständig.

Verifiziert gegen `packages/netron-browser/src/auth/`.

## Einbindung {#wiring}

Übergeben Sie einen `AuthenticationClient` an den Transport-Client. Der
Client hängt das Token an jede Anfrage an, und die integrierte
`auth-error-handler`-Middleware aktualisiert bei 401 und wiederholt die Anfrage:

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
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

// Refresh-then-retry on 401 (and surface 403 / 429):
client.use(createAuthErrorMiddleware({
  authClient:        auth,
  onSessionExpired:  () => location.assign('/sign-in?reason=expired'),
}));

// On sign-in success (an AuthResult from your authenticate call):
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> `AuthenticationClient` ist die tatsächliche Klasse – es gibt keinen
> `AuthManager`, kein `setTokens` und kein `clear()`. Verwenden Sie `setAuth()` /
> `clearAuth()` / `logout()` und `getToken()`.

## Konstruktor-Optionen {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — alle Felder sind optional:

| Option | Standard | Hinweise |
| ------ | -------- | -------- |
| `storage` | `new MemoryTokenStorage()` | Eine `TokenStorage`-Instanz (siehe unten). **Secure-by-default** – Arbeitsspeicher statt localStorage. |
| `storageKey` | `'netron_auth_token'` | Komfortfunktion: Wenn `storage` weggelassen wird, aber `storageKey` gesetzt ist, wird ein `LocalTokenStorage(storageKey)` erstellt |
| `autoRefresh` | `true` | Aktualisierung vor Ablauf planen |
| `refreshThreshold` | `5 * 60_000` | So viele ms vor `expiresAt` aktualisieren |
| `autoAttach` | `true` | Das Token an ausgehende Anfragen anhängen |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatische Abmeldung bei Inaktivität |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | An-/Abmeldung über Tabs hinweg synchronisieren |
| `transport` | — | Eine Token-Transportstrategie (Bearer / Cookie / Hybrid – siehe unten) |

## Speicher-Backends {#storage-backends}

`storage` erwartet eine `TokenStorage`-**Instanz** (keinen String).
Vier Implementierungen werden mit `@omnitron-dev/netron-browser` ausgeliefert:

| Klasse | Überdauert | Anwendungsfall |
| ------ | ---------- | -------------- |
| `MemoryTokenStorage` | nichts (Reload löscht) | **Standard.** Höchste Sicherheit; Benutzer muss sich beim Neuladen erneut authentifizieren |
| `LocalTokenStorage(key?)` | Schließen von Tabs + Reload | Langlebige Sitzungen; für die meisten Apps |
| `SessionTokenStorage(key?)` | Schließen von Tabs (pro Tab) | „Angemeldet bleiben“ deaktiviert |
| `NoopTokenStorage` | — | Cookie-Modus – der Browser hält ein HttpOnly-Cookie, clientseitig wird nichts gespeichert |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Das `TokenStorage`-Interface besteht aus `getToken() / setToken() /
removeToken() / hasToken()` sowie den generischen Methoden `getValue() / setValue()
/ removeValue()` (der Client persistiert neben dem Token einen serialisierten Kontext).

### Token-Transporte (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Wie das Token zum Server gelangt, wird über ein austauschbares
`IClientTokenTransport` (T#176) gesteuert. Übergeben Sie eine Instanz als `transport`:

| Transport | Sendet | Verwendung |
| --------- | ------ | ---------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>`-Header (+ `?token=` bei WS) | Standard-Bearer-Token-Modell |
| `CookieClientTokenTransport` | nichts – setzt `credentials: 'include'`, sodass der Browser das HttpOnly-Cookie sendet | Authentifizierung im Cookie-Modus (mit `NoopTokenStorage` kombinieren) |
| `HybridClientTokenTransport` | beides – Cookie-Credentials + Bearer-Header | Migration / Dual-Modus |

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
Struktur, die der Authentifizierungs-Task Ihres Servers zurückgibt):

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
`metadata.accessToken` und das Refresh-Token aus
`metadata.refreshToken` und nutzt `context.token.expiresAt` für die
proaktive Aktualisierung. Für ein reines Token (ohne vollständiges Ergebnis) verwenden Sie
`setToken(token, context?)`.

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

Die proaktive Aktualisierung (`autoRefresh` + `refreshThreshold`) deckt Zeitversatz (Clock Skew)
und langsame Netzwerke ab; die reaktive `auth-error-handler`-Middleware
fängt Fälle ab, in denen ein Ablauf mitten während einer Anfrage auftritt.

### Deduplizierung gleichzeitiger Anfragen {#concurrent-request-deduplication}

`refreshToken()` fasst gleichzeitige Aufrufe über ein einzelnes gemeinsames
`refreshPromise` zusammen – mehrere Anfragen, die gleichzeitig mit 401 fehlschlagen,
teilen sich einen einzigen Refresh-Aufruf, statt jeweils einzeln den Endpunkt anzusprechen.

## Tab-übergreifende Synchronisierung {#cross-tab-sync}

Mit `crossTabSync: { enabled: true }` werden An- und Abmeldungen in einem
Tab über das `storage`-Event an andere Tabs weitergegeben (der
Client schreibt einen Datensatz in `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` schalten dies zur Laufzeit
um.) Die Tab-übergreifende Auth-Synchronisierung verwendet `storage`-Events; die separate
Multi-Tab-WebSocket-Leader-Election-Funktion ist davon unabhängig.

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

Wenn der Timeout abläuft, löst der Client `'inactivity'` aus, ruft
`onInactivity` (falls angegeben) auf und führt dann `clearAuth()` aus. Abonnieren Sie das Event, um
in Ihrer App darauf zu reagieren:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Event-Abonnements {#event-subscriptions}

Abonnieren Sie Events mit `on(event, handler)` und melden Sie sie mit
`off(event, handler)` wieder ab. Die sechs Event-Typen:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React-Integration {#react-integration}

Der `AuthProvider` aus netron-react umschließt den Authentifizierungs-Lebenszyklus und
stellt `useAuth()` bereit. Die Anmeldung läuft über den `onLogin`-Handler des Providers;
Komponenten rufen `login` / `logout` auf (die vollständige Provider-API finden Sie im
[Abschnitt zur Authentifizierung in netron-react](./react.md#authentication)):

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

`<AuthGuard>` rendert seine Children im authentifizierten Zustand, andernfalls seinen
`fallback` (und unterstützt `redirectTo`); `<GuestGuard>` bildet das Gegenstück.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` steuern den Zugriff anhand von RBAC.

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

Der zweistufige Ablauf hält das 2FA-Eingabefeld aus dem Passwortformular heraus,
bis es tatsächlich benötigt wird. (In React sollten Sie `useAuth().login(values)` bevorzugen –
es führt das `onLogin` des Providers aus und ruft automatisch `setAuth` für Sie auf.)

## Anmeldeablauf mit WebAuthn / Passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Dem Client ist die Quelle gleichgültig – `setAuth` speichert das
Ergebnis unabhängig von der verwendeten Methode auf dieselbe Weise.

## Programmatischer Token-Zugriff (Fortgeschritten) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Nützlich für direkte `fetch`-Aufrufe außerhalb des RPC-Clients (Datei-Uploads,
SDKs von Drittanbietern) – fügen Sie `getAuthHeaders()` einfach in Ihre Anfrage ein.

## Benutzerdefinierter Refresh {#custom-refresh}

`refreshConfig` definiert die Refresh-Anfrage – verwenden Sie `buildBody` /
`headers` / `method`, wenn der Refresh kein einfaches
`POST { refreshToken }` ist:

```typescript
new AuthenticationClient({
  refreshConfig: {
    endpoint:  '/auth/refresh',
    method:    'POST',
    headers:   { 'X-CSRF-Token': readCsrfCookie() },
    buildBody: (refreshToken) => JSON.stringify({ refreshToken }),
  },
});
```

## Sicherheitsaspekte {#security-considerations}

- **Die Standardspeicherung erfolgt im Arbeitsspeicher** – Secure-by-default. Aktivieren Sie
  `LocalTokenStorage` nur dann, wenn eine Persistenz über
  Reloads hinweg erforderlich ist, und beachten Sie, dass Tokens im localStorage für jedes
  Skript auf derselben Origin zugänglich sind (XSS = Token-Kompromittierung).
- **HttpOnly-Cookies** sind immun gegen XSS, benötigen aber einen CSRF-Schutz –
  verwenden Sie `CookieClientTokenTransport` + `NoopTokenStorage`
  und die `csrf`-Middleware (`createCsrfMiddleware`). Entscheiden Sie sich für ein
  Modell und bleiben Sie konsequent dabei.
- **Protokollieren Sie niemals Tokens.** Auch nicht auf dem `debug`-Level.
- **Der Inaktivitäts-Timeout** ist wichtig für gemeinsam genutzte oder öffentliche Computer –
  Standardwert sind 30 Min.; halten Sie ihn für Admin-Oberflächen kurz.
- **Hooks zur Token-Rotation** (`auth.on('token-refreshed', …)`) können
  Sitzungsrotationen in einem Sicherheits-Dashboard sichtbar machen.

## Bewährte Praktiken {#best-practices}

- **Ein `AuthenticationClient` pro App**, eingebunden, bevor irgendwelche RPC-Aufrufe
  ausgelöst werden.
- **Binden Sie ihn an den Transport** (`new HttpClient({ url, auth })`),
  sodass Tokens automatisch mitgesendet werden; fügen Sie `createAuthErrorMiddleware`
  für den Refresh bei 401 hinzu.
- **Verwenden Sie ein echtes `expiresAt`** (über `context.token.expiresAt` des
  Ergebnisses), damit `autoRefresh` proaktiv ausgelöst wird,
  statt eine fehlgeschlagene Anfrage pro Zyklus in Kauf zu nehmen.
- **`crossTabSync: { enabled: true }`**, sofern Sie keinen
  konkreten Grund dagegen haben.

## Anti-Patterns {#anti-patterns}

- **Speichern von Tokens sowohl in Cookies als auch im localStorage.** Wählen Sie ein
  Transportmodell; gemischte Ansätze verursachen Fehler beim Aktualisieren und Löschen.
- **Zugriff auf `AuthManager` / `setTokens`.** Diese existieren
  nicht – es sind `AuthenticationClient` + `setAuth` / `clearAuth`.

## Siehe auch {#see-also}

- [netron-react-Authentifizierung](./react.md#authentication) — der React-Provider + Guards
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Authentifizierung im Cookie-Modus](../../auth/index.md) — das Cookie-Modell für geschlossene Plattformen
