---
sidebar_position: 7
id: "it/frontend/netron/auth"
slug: "/it/docs/frontend/netron/auth"
title: "Client di autenticazione"
description: "AuthenticationClient — archiviazione dei token, rinnovo automatico, sincronizzazione tra schede e timeout di inattività."
locale: "it"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Client di autenticazione {#auth-client}

:::info
Per il modello di autorizzazione dell'intero framework (stringhe di permesso,
ABAC, bridge RLS) inizia da [Autenticazione e autorizzazione](../../auth/index.md).
Questa pagina è il riferimento per il **ciclo di vita dei token** lato browser.
:::

`AuthenticationClient` (da `@omnitron-dev/netron-browser`)
gestisce lo stato di autenticazione lato browser: dove risiede il token,
quando rinnovarlo, come propagare accesso e disconnessione tra le schede e
quando far scadere una sessione inattiva.

Lo colleghi a un client di trasporto (HTTP o WebSocket) in modo che ogni
chiamata RPC includa il token e che un rinnovo venga avviato automaticamente su
401. Nelle app React è solitamente incapsulato da
[`AuthProvider`](./react.md#authentication) di netron-react — ma il client
funziona anche in modo autonomo.

Verificato rispetto a `packages/netron-browser/src/auth/`.

## Collegamento {#wiring}

Passa un'istanza di `AuthenticationClient` al client di trasporto. Il
client allega il token a ogni richiesta e il middleware integrato
`auth-error-handler` esegue il rinnovo e ritenta su 401:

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

> `AuthenticationClient` è la classe effettiva — non esistono
> `AuthManager`, `setTokens` né `clear()`. Usa `setAuth()` /
> `clearAuth()` / `logout()` e `getToken()`.

## Opzioni del costruttore {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — tutti i campi sono opzionali:

| Opzione | Predefinito | Note |
| ------- | ----------- | ---- |
| `storage` | `new MemoryTokenStorage()` | Un'istanza di `TokenStorage` (vedi sotto). **Sicuro per impostazione predefinita** — in memoria, non in localStorage. |
| `storageKey` | `'netron_auth_token'` | Comodità: se `storage` è omesso ma `storageKey` è impostato, viene creato un `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Pianifica un rinnovo prima della scadenza |
| `refreshThreshold` | `5 * 60_000` | Rinnova con questo anticipo in ms rispetto a `expiresAt` |
| `autoAttach` | `true` | Allega il token alle richieste in uscita |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Disconnessione automatica per inattività |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Sincronizza accesso/disconnessione tra le schede |
| `transport` | — | Una strategia di trasporto del token (Bearer / Cookie / Hybrid — vedi sotto) |

## Backend di archiviazione {#storage-backends}

`storage` accetta un'**istanza** di `TokenStorage` (non una stringa).
Quattro implementazioni sono fornite da `@omnitron-dev/netron-browser`:

| Classe | Sopravvive a | Caso d'uso |
| ------ | ------------ | ---------- |
| `MemoryTokenStorage` | niente (il ricaricamento cancella) | **Predefinito.** Massima sicurezza; l'utente si riautentica al ricaricamento |
| `LocalTokenStorage(key?)` | chiusura scheda + ricaricamento | Sessioni di lunga durata; la maggior parte delle app |
| `SessionTokenStorage(key?)` | chiusura scheda (per scheda) | «Ricordami disattivato» |
| `NoopTokenStorage` | — | Modalità cookie — il browser conserva un cookie HttpOnly, nulla viene salvato lato client |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

L'interfaccia `TokenStorage` è `getToken() / setToken() /
removeToken() / hasToken()` più i metodi generici `getValue() / setValue()
/ removeValue()` (il client persiste un contesto serializzato
accanto al token).

### Trasporti dei token (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Il modo in cui il token raggiunge il server è gestito da un
`IClientTokenTransport` intercambiabile (T#176). Passane uno come `transport`:

| Trasporto | Invia | Utilizzo |
| --------- | ----- | -------- |
| `BearerClientTokenTransport` | header `Authorization: Bearer <token>` (+ `?token=` su WS) | Modello predefinito con bearer token |
| `CookieClientTokenTransport` | nulla — imposta `credentials: 'include'` affinché il browser invii il cookie HttpOnly | Autenticazione in modalità cookie (abbinalo a `NoopTokenStorage`) |
| `HybridClientTokenTransport` | entrambi — credenziali cookie + header bearer | Migrazione / doppia modalità |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Strutture di token e risultato {#token--result-shapes}

Dopo l'autenticazione, consegni al client un `AuthResult` (la
struttura restituita dal task di autenticazione del tuo server):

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

`setAuth(result)` legge il token di accesso da
`metadata.accessToken` e il token di rinnovo da
`metadata.refreshToken`, e utilizza `context.token.expiresAt` per il
rinnovo proattivo. Per un token semplice (senza risultato completo) usa
`setToken(token, context?)`; la chiamata a `setToken` scarta qualsiasi token di rinnovo precedente
e ruota `sessionId` quando l'utente o il token opaco cambia.

## Flusso di rinnovo automatico {#auto-refresh-flow}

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

Il rinnovo proattivo (`autoRefresh` + `refreshThreshold`) copre il disallineamento degli orologi
e le reti lente; il middleware reattivo `auth-error-handler`
copre un rinnovo scattato a metà richiesta.

### Deduplicazione delle richieste concorrenti e isolamento della sessione {#concurrent-request-deduplication}

`refreshToken()` unifica le chiamate concorrenti solo quando condividono lo **stesso
token di rinnovo**. Se durante un rinnovo in corso si verificano logout, sostituzione della sessione (`setAuth` / `clearAuth`) o un
cambio di token, `AuthenticationClient` interrompe la `fetch`
superata e risolve i chiamanti del vecchio rinnovo con
`{ success: false, error: 'Token refresh superseded' }`.

Ogni transizione di sessione incrementa `auth.getSessionRevision()` (i normali
rinnovi per lo stesso utente mantengono stabile la revisione). `HttpClient`, `WebSocketClient`
e `createAuthErrorMiddleware` acquisiscono `auth:revision` prima di inviare una
richiesta: se la sessione cambia prima dell'invio, la chiamata si interrompe con un
`AbortError` (`'Session changed'`), e un `401` obsoleto proveniente da una sessione precedente
non cancella mai né ritenta su una sessione più recente.

### Osservazione delle modifiche dell'ambito di autenticazione (`watchAuthScope`) {#watching-auth-scope-changes}

Usa `watchAuthScope(auth, onChange)` (esportato da
`@omnitron-dev/netron-browser`) per ripulire lo stato dell'applicazione o della cache quando
l'identità effettiva o l'ambito di autorizzazione cambia senza resettare nei normali
rinnovi di token nello stesso ambito:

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
token opachi (privi di `sessionId` o `userId`) o su `context.metadata` non vuoto.
`NetronReactClient` e `MultiBackendClient` collegano `watchAuthScope` automaticamente.

## Sincronizzazione tra schede {#cross-tab-sync}

Con `crossTabSync: { enabled: true }`, l'accesso / la disconnessione in una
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
runtime.) A seguito di un evento di sincronizzazione tra schede, la scheda ricevente reimposta il proprio stato locale su
non autenticato prima di ripristinarlo dallo storage e azzera il timer di inattività.
La sincronizzazione auth tra schede usa gli eventi `storage`; la funzionalità separata di elezione del leader WebSocket multi-scheda non è correlata.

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

## Integrazione con React {#react-integration}

`AuthProvider` di netron-react incapsula il ciclo di vita auth ed
espone `useAuth()`. L'accesso avviene tramite il gestore
`onLogin` del provider; i componenti chiamano `login` / `logout` (vedi la
[sezione auth di netron-react](./react.md#authentication) per l'API
completa del provider):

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

`useAuth()` restituisce `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Guardie di rotta {#route-guards}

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

`<AuthGuard>` renderizza i figli quando autenticato, altrimenti il suo
`fallback` (e può usare `redirectTo`); `<GuestGuard>` è l'inverso.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` filtrano l'accesso
in base a RBAC.

### Contenuti filtrati per ruolo {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` verifica `roles` nel contesto; `hasAnyRole(roles)`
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

Il flusso in due passaggi mantiene l'input 2FA fuori dal form della password
finché non serve. (Tramite React, preferisci `useAuth().login(values)` —
esegue `onLogin` del provider e chiama `setAuth` al posto tuo.)

## Flusso di accesso con WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Al client non importa la sorgente — `setAuth` salva il
risultato allo stesso modo indipendentemente dal metodo.

## Accesso programmatico al token (avanzato) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Utile per chiamate `fetch` dirette al di fuori del client RPC (caricamento
file, SDK di terze parti) — unisci `getAuthHeaders()` nella tua
richiesta.

## Rinnovo personalizzato {#custom-refresh}

`refreshConfig` modella la richiesta di rinnovo — usa `buildBody` /
`headers` / `method` quando il rinnovo non è un semplice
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

- **Lo storage predefinito è in memoria** — sicuro per impostazione predefinita. Scegli
  `LocalTokenStorage` solo quando hai bisogno di persistenza tra i
  ricaricamenti e tieni presente che i token in localStorage sono accessibili
  da qualsiasi script sull'origine (XSS = compromissione del token).
- **I cookie HttpOnly** sono immuni a XSS ma richiedono protezione
  CSRF — usa `CookieClientTokenTransport` + `NoopTokenStorage`
  e il middleware `csrf` (`createCsrfMiddleware`). Scegli un
  modello e attieniti a quello.
- **Non registrare i token nei log.** Nemmeno a livello `debug`.
- **Il timeout di inattività** è importante per computer condivisi / pubblici —
  predefinito 30 min; mantienilo breve per le interfacce di amministrazione.
- **Gli hook di rotazione dei token** (`auth.on('token-refreshed', …)`) possono
  esporre la rotazione della sessione in una dashboard di sicurezza.

## Buone pratiche {#best-practices}

- **Un `AuthenticationClient` per app**, collegato prima che parta qualsiasi
  chiamata RPC.
- **Collegalo al trasporto** (`new HttpClient({ url, auth })`)
  affinché i token fluiscano automaticamente; aggiungi `createAuthErrorMiddleware`
  per il rinnovo su 401.
- **Usa un vero `expiresAt`** (tramite
  `context.token.expiresAt` del risultato) in modo che `autoRefresh` si attivi in modo proattivo
  invece di avere una richiesta fallita per ciclo.
- **`crossTabSync: { enabled: true }`** a meno che tu non abbia un
  motivo specifico per non farlo.

## Anti-pattern {#anti-patterns}

- **Salvare i token sia nei cookie che in localStorage.** Scegli un
  modello di trasporto; approcci misti causano bug di rinnovo / cancellazione.
- **Cercare `AuthManager` / `setTokens`.** Non
  esistono — si usa `AuthenticationClient` + `setAuth` / `clearAuth`.

## Vedi anche {#see-also}

- [auth di netron-react](./react.md#authentication) — il provider React + le guardie
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Autenticazione in modalità cookie](../../auth/index.md) — il modello a cookie della piattaforma chiusa
