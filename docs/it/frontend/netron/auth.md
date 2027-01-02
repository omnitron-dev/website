---
sidebar_position: 7
id: "it/frontend/netron/auth"
slug: "/it/docs/frontend/netron/auth"
title: "Client di autenticazione"
description: "AuthenticationClient — archiviazione dei token, auto-refresh, sincronizzazione cross-tab e timeout di inattività."
locale: "it"
canonicalId: "frontend/netron/auth"
canonicalSha256: "fe1837192dab7ab0"
---

# Client di autenticazione {#auth-client}

:::info
Per il modello di autorizzazione dell'intero framework (stringhe di permesso,
ABAC, bridge RLS) inizia da [Autenticazione e autorizzazione](../../auth/index.md).
Questa pagina è il riferimento per il **ciclo di vita dei token** lato browser.
:::

`AuthenticationClient` (da `@omnitron-dev/netron-browser`)
gestisce lo stato di autenticazione lato browser: dove risiede il token,
quando eseguire il refresh, come propagare accesso e disconnessione tra le schede e
quando far scadere per timeout una sessione inattiva.

Lo colleghi a un client di trasporto (HTTP o WebSocket) affinché ogni
chiamata RPC includa il token e venga avviato automaticamente un refresh su
401. Nelle app React è solitamente incapsulato da [`AuthProvider`](./react.md#authentication)
di netron-react, ma il client funziona anche in modo standalone.

Verificato rispetto a `packages/netron-browser/src/auth/`.

## Collegamento {#wiring}

Passa un'istanza di `AuthenticationClient` al client di trasporto. Il
client allega il token a ogni richiesta e il middleware integrato
`auth-error-handler` esegue il refresh e ritenta in caso di 401:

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

> `AuthenticationClient` è la classe reale — non esiste nessun
> `AuthManager`, nessun `setTokens`, nessun `clear()`. Usa `setAuth()` /
> `clearAuth()` / `logout()` e `getToken()`.

## Opzioni del costruttore {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tutti i campi sono opzionali:

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `storage` | `new MemoryTokenStorage()` | Un'istanza di `TokenStorage` (vedi sotto). **Secure-by-default** — memoria, non localStorage. |
| `storageKey` | `'netron_auth_token'` | Comodità: se `storage` è omesso ma `storageKey` è impostato, viene creato un `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Pianifica un refresh prima della scadenza |
| `refreshThreshold` | `5 * 60_000` | Esegue il refresh questo numero di ms prima di `expiresAt` |
| `autoAttach` | `true` | Allega il token alle richieste in uscita |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Disconnessione automatica per inattività |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sincronizza accesso/disconnessione tra le schede |
| `transport` | — | Una strategia di trasporto del token (Bearer / Cookie / Hybrid — vedi sotto) |

## Backend di archiviazione {#storage-backends}

`storage` accetta un'**istanza** di `TokenStorage` (non una stringa).
`@omnitron-dev/netron-browser` include quattro implementazioni:

| Classe | Sopravvive a | Caso d'uso |
| ------ | ------------ | ---------- |
| `MemoryTokenStorage` | niente (il ricaricamento cancella) | **Predefinito.** Massima sicurezza; l'utente si riautentica al ricaricamento |
| `LocalTokenStorage(key?)` | chiusura scheda + ricaricamento | Sessioni di lunga durata; maggior parte delle app |
| `SessionTokenStorage(key?)` | chiusura scheda (per singola scheda) | "Ricordami disattivato" |
| `NoopTokenStorage` | — | Modalità cookie — il browser mantiene un cookie HttpOnly, nulla viene salvato lato client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

L'interfaccia `TokenStorage` prevede `getToken() / setToken() /
removeToken() / hasToken()` oltre ai metodi generici `getValue() / setValue()
/ removeValue()` (il client persiste un contesto serializzato
insieme al token). `LocalTokenStorage` e `SessionTokenStorage` operano in modalità
best-effort: gli errori di scrittura nello storage (come restrizioni della navigazione privata o
quota superata) vengono ignorati silenziosamente anziché sollevare eccezioni.

### Trasporti dei token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Il modo in cui il token raggiunge il server è gestito tramite un componente collegabile
`IClientTokenTransport` (T#176). Passane uno come `transport`:

| Trasporto | Invia | Opzioni / Utilizzo |
| --------- | ----- | ------------------ |
| `BearerClientTokenTransport` | Header `Authorization: Bearer <token>` (+ `?token=` su WS) | Modello predefinito a bearer token; accetta `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | nulla — imposta `credentials: 'include'` affinché il browser invii il cookie HttpOnly | Autenticazione in modalità cookie (da abbinare a `NoopTokenStorage`); accetta `{ credentials? }` |
| `HybridClientTokenTransport` | entrambi — credenziali cookie + header bearer | Migrazione / doppia modalità; accetta `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Avvertenza su refresh e logout in modalità cookie"}
In `v0.4.48`, le chiamate `fetch()` integrate di `refreshConfig` e `logoutConfig`
in `AuthenticationClient` **non** inoltrano `credentials: 'include'` di `transport`, e
`refreshToken()` restituisce immediatamente `{ success: false, error: 'No refresh token available' }`
quando non è presente alcun `refreshToken` mantenuto lato client (condizione sempre vera con
`NoopTokenStorage`). In modalità cookie HttpOnly, esegui il refresh e il logout tramite
una chiamata `fetch(..., { credentials: 'include' })` o RPC esplicita e poi invoca
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Formati di token e risultati {#token--result-shapes}

Dopo l'autenticazione, passi al client un `AuthResult` (la
struttura restituita dal task di autenticazione del server):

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

`setAuth(result)` è un no-op silenzioso se `!result.success || !result.context`;
altrimenti risolve il token di accesso da `metadata.accessToken`, ripiegando
su `metadata.token` e `context.metadata.token`, legge `metadata.refreshToken`
e usa `context.token.expiresAt` per il refresh proattivo. Per un token semplice (senza
risultato completo) usa `setToken(token, context?)`: passare una stringa vuota chiama
`clearAuth()`, gli aggiornamenti per lo stesso utente preservano `refreshToken` e
`sessionId` esistenti, mentre cambiare utente o usare un token opaco scarta il
`refreshToken` precedente e ruota `sessionId`.

## Flusso di auto-refresh {#auto-refresh-flow}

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

Il refresh proattivo (`autoRefresh` + `refreshThreshold`) copre il clock skew
e le reti lente; il middleware reattivo `auth-error-handler`
copre un refresh scattato a metà richiesta.

### Deduplicazione delle richieste concorrenti e isolamento della sessione {#concurrent-request-deduplication}

`refreshToken()` accorpa le chiamate concorrenti solo quando condividono lo **stesso
refresh token**. Se durante un refresh in corso avvengono un logout, una sostituzione della sessione (`setAuth` / `clearAuth`) o una
modifica del token, `AuthenticationClient` annulla la
`fetch` superata e risolve i chiamanti del vecchio refresh con
`{ success: false, error: 'Token refresh superseded' }`.

Ogni transizione di sessione incrementa `auth.getSessionRevision()` (i normali
refresh dello stesso utente mantengono stabile la revisione). `HttpClient`, `WebSocketClient`
e `createAuthErrorMiddleware` catturano `auth:revision` prima di inviare una
richiesta: se la sessione cambia prima dell'invio, la chiamata viene annullata con un
`AbortError` (`'Session changed'`), e un `401` obsoleto di una sessione precedente
non cancella né ritenta mai su una sessione più recente.

### Osservazione dei cambiamenti dello scope di autenticazione (`watchAuthScope`) {#watching-auth-scope-changes}

Usa `watchAuthScope(auth, onChange)` (esportato da
`@omnitron-dev/netron-browser`) per ripulire lo stato dell'applicazione o della cache quando
l'identità effettiva o lo scope dei permessi cambiano, senza azzerarlo durante i normali
refresh dei token con lo stesso scope:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` si sottoscrive a `'authenticated'`, `'unauthenticated'` e
`'cross-tab-sync'`, confronta `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` e si attiva in modo conservativo su
token opachi (`sessionId` o `userId` mancanti) o `context.metadata` non vuoto.
`NetronReactClient` e `MultiBackendClient` collegano `watchAuthScope` automaticamente.

## Sincronizzazione cross-tab {#cross-tab-sync}

Con `crossTabSync: { enabled: true }`, l'accesso / disconnessione in una
scheda si propaga alle altre tramite l'evento `storage` dello storage (il
client scrive un record in `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` la attivano/disattivano a
runtime.) Alla ricezione di un evento di sincronizzazione cross-tab, la scheda destinataria reimposta il proprio stato locale su
non autenticato prima di ripristinarlo dallo storage e reimposta il timer di inattività.
La sincronizzazione dell'autenticazione cross-tab usa eventi `storage`; la funzionalità separata di
elezione del leader WebSocket multi-tab non è correlata.

## Timeout di inattività {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Quando il timeout scade, il client emette `'inactivity'`, chiama
`onInactivity` (se fornito), quindi `clearAuth()`. Sottoscriviti per reagire
nella tua app:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Sottoscrizioni agli eventi {#event-subscriptions}

Sottoscriviti con `on(event, handler)` / annulla la sottoscrizione con
`off(event, handler)`. I sei tipi di evento:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Integrazione React {#react-integration}

`AuthProvider` di netron-react incapsula il ciclo di vita dell'autenticazione ed
espone `useAuth()`. L'accesso passa attraverso il gestore
`onLogin` del provider; i componenti chiamano `login` / `logout` (vedi la
[sezione auth di netron-react](./react.md#authentication) per l'API
completa del provider):

```tsx
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';
import { AuthProvider, useAuth } from '@omnitron-dev/netron-react/auth';

// Share one AuthenticationClient between NetronReactClient and AuthProvider
// so outgoing RPC calls attach tokens and cache scope clears on auth changes.
const auth = new AuthenticationClient({
  refreshConfig: { endpoint: '/auth/refresh' },
  storage: new LocalTokenStorage(),
  autoRefresh: true,
});
const client = new NetronReactClient({
  url: 'https://api.example.com',
  transport: 'http',
  auth: { client: auth },
});

<NetronProvider client={client}>
  <AuthProvider
    client={auth}
    onLogin={(credentials) => client.invoke('auth', 'signIn', [credentials])}
  >
    <Outlet />
  </AuthProvider>
</NetronProvider>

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

`useAuth()` restituisce `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Passa un `AuthenticationClient` esistente tramite la prop `client` di `AuthProvider` quando
condividi l'autenticazione con `NetronReactClient` o quando configuri
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
o `crossTabSync` (`AuthConfig` inoltra solo `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` e `logoutEndpoint`).
`AuthProvider` accetta anche i callback `onAuthenticated`, `onLogout` e `onError`.
Le esportazioni complementari da `@omnitron-dev/netron-react/auth` includono
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` e `<Hide>`.

### Guardie di routing {#route-guards}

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

`<AuthGuard>` renderizza i figli quando autenticato, altrimenti il suo stato `fallback` o
`loading`, e accetta anche prop RBAC/personalizzate integrate (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` è
l'inverso. `<RoleGuard role="…">` e `<PermissionGuard permission="…">`
forniscono controlli RBAC dedicati. Nota che `redirectTo` su `AuthGuard` e
`GuestGuard` naviga tramite `window.location.href = redirectTo` (un ricaricamento
completo della pagina anziché una navigazione tramite router SPA).

### Contenuti protetti da ruolo {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` verifica i `roles` del contesto; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` coprono i casi con array.

## Flusso di accesso con 2FA {#sign-in-flow-with-2fa}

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

Il flusso in due passaggi mantiene il campo 2FA fuori dal modulo della password
finché non è necessario. (In React, preferisci `useAuth().login(values)` —
esegue l'`onLogin` del provider e chiama `setAuth` per te.)

## Flusso di accesso con WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Al client non importa la sorgente — `setAuth` memorizza il
risultato allo stesso modo indipendentemente dal metodo.

## Accesso programmatico ai token (avanzato) {#programmatic-token-access-advanced}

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

Usa `auth.setRefreshToken(token, expiresAt?)` per aggiornare direttamente un refresh
token e chiama `auth.destroy()` quando dismetti un'istanza del client per scollegare
i suoi listener `window` di storage/attività e i timer. Utile per chiamate `fetch` dirette
al di fuori del client RPC (caricamento di file, SDK di terze parti) — unisci
`getAuthHeaders()` e `getRequestCredentials()` nella tua richiesta.

## Refresh personalizzato {#custom-refresh}

`refreshConfig` modella la richiesta di refresh — usa `buildBody` /
`headers` / `method` quando il refresh non è una semplice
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

## Considerazioni sulla sicurezza {#security-considerations}

- **Lo storage predefinito è la memoria** — secure-by-default. Scegli
  `LocalTokenStorage` solo quando hai bisogno di persistenza tra i
  ricaricamenti, tenendo presente che i token in localStorage sono accessibili
  da qualsiasi script sull'origine (XSS = compromissione del token).
- **I cookie HttpOnly** sono immuni a XSS ma richiedono protezione
  CSRF — usa `CookieClientTokenTransport` + `NoopTokenStorage`
  e il middleware `csrf` (`createCsrfMiddleware`). Scegli un solo
  modello e attieniti a esso.
- **Non registrare i token nei log.** Nemmeno a livello `debug`.
- **Il timeout di inattività** è importante per computer condivisi o pubblici —
  il valore predefinito è 30 min; mantienilo breve per le interfacce di amministrazione.
- **Gli hook di rotazione dei token** (`auth.on('token-refreshed', …)`) possono
  esporre la rotazione delle sessioni in una dashboard di sicurezza.

## Best practice {#best-practices}

- **Un `AuthenticationClient` per app**, collegato prima che venga avviata qualsiasi chiamata RPC.
- **Collegalo al trasporto** (`new HttpClient({ url, auth })`) in modo che i token vengano trasmessi automaticamente; aggiungi `createAuthErrorMiddleware` per il refresh su 401.
- **Usa un `expiresAt` reale** (tramite `context.token.expiresAt` del risultato) così `autoRefresh` si attiva in modo proattivo invece di generare una richiesta fallita per ciclo.
- **`crossTabSync: { enabled: true }`** a meno che tu non abbia un motivo specifico per evitarlo.

## Anti-pattern {#anti-patterns}

- **Salvare i token sia nei cookie sia in localStorage.** Scegli un solo modello di trasporto; gli approcci misti causano bug in fase di refresh e cancellazione.
- **Provare a usare `AuthManager` / `setTokens`.** Non esistono: occorre usare `AuthenticationClient` + `setAuth` / `clearAuth`.

## Vedi anche {#see-also}

- [Autenticazione netron-react](./react.md#authentication) — il provider React e le guard
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autenticazione in modalità cookie](../../auth/index.md) — il modello a cookie per piattaforma chiusa
