---
sidebar_position: 7
id: "pl/frontend/netron/auth"
slug: "/pl/docs/frontend/netron/auth"
title: "Klient uwierzytelniania"
description: "AuthenticationClient — przechowywanie tokenów, automatyczne odświeżanie, synchronizacja między kartami, limit czasu bezczynności."
locale: "pl"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Klient uwierzytelniania {#auth-client}

:::info
Aby poznać model autoryzacji obejmujący cały framework (ciągi uprawnień,
ABAC, mostek RLS), zacznij od [Uwierzytelnianie i autoryzacja](../../auth/index.md).
Ta strona jest dokumentacją referencyjną **cyklu życia tokenu** po stronie przeglądarki.
:::

`AuthenticationClient` (z pakietu `@omnitron-dev/netron-browser`)
zarządza stanem uwierzytelniania po stronie przeglądarki: miejscem przechowywania tokenu,
momentem jego odświeżania, propagacją logowania i wylogowania między kartami oraz
wygaszaniem bezczynnej sesji.

Podłączasz go do klienta transportowego (HTTP lub WebSocket), dzięki czemu każde
wywołanie RPC przenosi token, a odświeżenie uruchamia się automatycznie przy kodzie
401. W aplikacjach React jest zazwyczaj opakowany przez [`AuthProvider`](./react.md#authentication)
z pakietu netron-react — ale klient działa również samodzielnie.

Zweryfikowano względem `packages/netron-browser/src/auth/`.

## Podłączanie {#wiring}

Przekaż instancję `AuthenticationClient` do klienta transportowego. Klient
dołącza token do każdego żądania, a wbudowany middleware `auth-error-handler`
odświeża token i ponawia żądanie przy kodzie 401:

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

> `AuthenticationClient` to właściwa klasa — nie istnieją
> `AuthManager`, `setTokens` ani `clear()`. Używaj `setAuth()` /
> `clearAuth()` / `logout()` oraz `getToken()`.

## Opcje konstruktora {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — wszystkie pola są opcjonalne:

| Opcja | Domyślnie | Uwagi |
| ----- | --------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Instancja `TokenStorage` (zobacz poniżej). **Domyślnie bezpieczne** — pamięć, a nie localStorage. |
| `storageKey` | `'netron_auth_token'` | Udogodnienie: jeśli `storage` zostanie pominięte, a `storageKey` ustawione, tworzona jest instancja `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Planuje odświeżenie przed wygaśnięciem |
| `refreshThreshold` | `5 * 60_000` | Odświeża o tyle ms przed `expiresAt` |
| `autoAttach` | `true` | Dołącza token do żądań wychodzących |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatyczne wylogowanie przy bezczynności |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchronizuje logowanie i wylogowanie między kartami |
| `transport` | — | Strategia transportu tokenu (Bearer / Cookie / Hybrid — zobacz poniżej) |

## Backendy przechowywania {#storage-backends}

Parametr `storage` przyjmuje **instancję** `TokenStorage` (a nie ciąg znaków).
Pakiet `@omnitron-dev/netron-browser` dostarcza cztery implementacje:

| Klasa | Przetrwa | Zastosowanie |
| ----- | -------- | ------------ |
| `MemoryTokenStorage` | nic (przeładowanie czyści stan) | **Domyślna.** Najwyższe bezpieczeństwo; użytkownik uwierzytelnia się ponownie po przeładowaniu |
| `LocalTokenStorage(key?)` | zamknięcie karty + przeładowanie | Długotrwałe sesje; większość aplikacji |
| `SessionTokenStorage(key?)` | zamknięcie karty (na poziomie karty) | Tryb „Nie pamiętaj mnie” |
| `NoopTokenStorage` | — | Tryb ciasteczek — przeglądarka przechowuje ciasteczko HttpOnly, nic nie jest zapisywane po stronie klienta |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Interfejs `TokenStorage` obejmuje metody `getToken() / setToken() /
removeToken() / hasToken()` oraz ogólne `getValue() / setValue()
/ removeValue()` (klient utrwala zserializowany kontekst
wraz z tokenem).

### Transporty tokenu (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Sposób dostarczania tokenu na serwer jest wymienny poprzez interfejs
`IClientTokenTransport` (T#176). Przekaż jego implementację jako `transport`:

| Transport | Wysyła | Zastosowanie |
| --------- | ------ | ------------ |
| `BearerClientTokenTransport` | nagłówek `Authorization: Bearer <token>` (+ `?token=` w WS) | Domyślny model z tokenem Bearer |
| `CookieClientTokenTransport` | nic — ustawia `credentials: 'include'`, aby przeglądarka wysyłała ciasteczko HttpOnly | Uwierzytelnianie oparte na ciasteczkach (w parze z `NoopTokenStorage`) |
| `HybridClientTokenTransport` | oba — poświadczenia ciasteczek + nagłówek Bearer | Migracja / tryb podwójny |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Struktury tokenu i wyniku {#token--result-shapes}

Po uwierzytelnieniu przekazujesz klientowi obiekt `AuthResult` (strukturę
zwracaną przez zadanie uwierzytelniania na serwerze):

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

Metoda `setAuth(result)` odczytuje token dostępu z
`metadata.accessToken`, a token odświeżania z
`metadata.refreshToken` i używa `context.token.expiresAt` do
proaktywnego odświeżania. Dla samego tokenu (bez pełnego wyniku) użyj
`setToken(token, context?)`; wywołanie `setToken` usuwa poprzedni token odświeżania
i rotuje `sessionId`, gdy zmienia się użytkownik lub nieprzezroczysty token.

## Przepływ automatycznego odświeżania {#auto-refresh-flow}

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

Odświeżanie proaktywne (`autoRefresh` + `refreshThreshold`) zabezpiecza przed
rozbieżnością zegarów i wolnymi sieciami; reaktywny middleware `auth-error-handler`
obsługuje odświeżenie wywołane w trakcie trwania żądania.

### Deduplikacja równoległych żądań i izolacja sesji {#concurrent-request-deduplication}

`refreshToken()` łączy równoległe wywołania tylko wtedy, gdy współdzielą ten **sam
token odświeżania**. Jeśli w trakcie trwania odświeżania nastąpi wylogowanie, zastąpienie sesji (`setAuth` / `clearAuth`) lub
zmiana tokenu, `AuthenticationClient` przerywa
zastąpione wywołanie `fetch` i rozwiązuje obietnice wywołujących starego odświeżenia wartością
`{ success: false, error: 'Token refresh superseded' }`.

Każda zmiana sesji zwiększa licznik `auth.getSessionRevision()` (zwykłe
odświeżenia tego samego użytkownika zachowują niezmienioną rewizję). `HttpClient`, `WebSocketClient`
oraz `createAuthErrorMiddleware` przechwytują `auth:revision` przed wysłaniem
żądania: jeśli sesja zmieni się przed wysłaniem, wywołanie zostaje przerwane z błędem
`AbortError` (`'Session changed'`), a przeterminowany kod `401` z poprzedniej sesji
nigdy nie wyczyści nowszej sesji ani nie ponowi w niej żądania.

### Obserwowanie zmian zakresu uwierzytelniania (`watchAuthScope`) {#watching-auth-scope-changes}

Użyj funkcji `watchAuthScope(auth, onChange)` (eksportowanej z
`@omnitron-dev/netron-browser`), aby wyczyścić stan aplikacji lub pamięci podręcznej, gdy
zmienia się efektywna tożsamość lub zakres uprawnień, bez resetowania przy rutynowych odświeżeniach tokenu w tym samym zakresie:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` subskrybuje zdarzenia `'authenticated'`, `'unauthenticated'` oraz
`'cross-tab-sync'`, porównuje `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` i zachowawczo wyzwala się dla
nieprzezroczystych tokenów (brak `sessionId` lub `userId`) albo niepustego `context.metadata`.
`NetronReactClient` oraz `MultiBackendClient` podłączają `watchAuthScope` automatycznie.

## Synchronizacja między kartami {#cross-tab-sync}

Przy ustawieniu `crossTabSync: { enabled: true }` logowanie i wylogowanie w jednej
karcie propaguje się do pozostałych poprzez zdarzenie `storage` (klient
zapisuje rekord pod kluczem `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` przełączają tę funkcję w
czasie działania.) Po otrzymaniu zdarzenia synchronizacji między kartami odbierająca karta resetuje swój lokalny stan do
nieuwierzytelnionego przed przywróceniem go z magazynu i resetuje licznik bezczynności.
Synchronizacja uwierzytelniania między kartami używa zdarzeń `storage`; odrębny mechanizm
wyboru lidera WebSocket dla wielu kart jest z nią niepowiązany.

## Limit czasu bezczynności {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Gdy limit czasu wygaśnie, klient emituje zdarzenie `'inactivity'`, wywołuje
`onInactivity` (jeśli zostało podane), a następnie `clearAuth()`. Zasubskrybuj je, aby zareagować
w swojej aplikacji:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Subskrypcje zdarzeń {#event-subscriptions}

Subskrybuj za pomocą `on(event, handler)` i anuluj subskrypcję przez
`off(event, handler)`. Sześć typów zdarzeń:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Integracja z Reactem {#react-integration}

Komponent `AuthProvider` z pakietu netron-react opakowuje cykl życia uwierzytelniania i
udostępnia hook `useAuth()`. Logowanie odbywa się przez procedurę obsługi `onLogin`
providera; komponenty wywołują `login` / `logout` (pełne API providera znajduje się w
[sekcji uwierzytelniania netron-react](./react.md#authentication)):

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

`useAuth()` zwraca `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Strażnicy tras {#route-guards}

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

`<AuthGuard>` renderuje komponenty potomne, gdy użytkownik jest uwierzytelniony, w przeciwnym razie swój
`fallback` (i może używać `redirectTo`); `<GuestGuard>` działa odwrotnie.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` ograniczają dostęp
na podstawie RBAC.

### Treść zależna od roli {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` sprawdza tablicę `roles` w kontekście; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` obsługują przypadki tablicowe.

## Przepływ logowania z 2FA {#sign-in-flow-with-2fa}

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

Dwuetapowy przepływ utrzymuje pole 2FA poza formularzem hasła,
dopóki nie będzie potrzebne. (W React preferuj `useAuth().login(values)` —
wywołuje ono `onLogin` providera i automatycznie wywołuje `setAuth`.)

## Przepływ logowania z WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Klient nie rozróżnia źródła — `setAuth` zapisuje
wynik tak samo niezależnie od metody.

## Programowy dostęp do tokenu (zaawansowane) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Przydatne przy bezpośrednich wywołaniach `fetch` poza klientem RPC (przesyłanie
plików, zewnętrzne SDK) — dołącz `getAuthHeaders()` do swojego
żądania.

## Niestandardowe odświeżanie {#custom-refresh}

`refreshConfig` kształtuje żądanie odświeżania — użyj `buildBody` /
`headers` / `method`, gdy odświeżanie nie jest zwykłym żądaniem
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

## Względy bezpieczeństwa {#security-considerations}

- **Domyślnym magazynem jest pamięć** — bezpieczne rozwiązanie domyślne. Włączaj
  `LocalTokenStorage` tylko wtedy, gdy potrzebujesz trwałości między
  przeładowaniami, i pamiętaj, że tokeny w localStorage są dostępne
  dla każdego skryptu w tej samej domenie (XSS = kompromitacja tokenu).
- **Ciasteczka HttpOnly** są odporne na XSS, ale wymagają ochrony przed
  CSRF — użyj `CookieClientTokenTransport` + `NoopTokenStorage`
  oraz middleware `csrf` (`createCsrfMiddleware`). Wybierz jeden
  model i trzymaj się go.
- **Nie loguj tokenów.** Nawet na poziomie `debug`.
- **Limit czasu bezczynności** ma znaczenie na komputerach współdzielonych i publicznych —
  domyślnie wynosi 30 min; w panelach administracyjnych ustaw krótszy czas.
- **Hooki rotacji tokenów** (`auth.on('token-refreshed', …)`) pozwalają
  prezentować rotację sesji w panelu bezpieczeństwa.

## Dobre praktyki {#best-practices}

- **Jeden `AuthenticationClient` na aplikację**, podłączony przed wysłaniem jakichkolwiek
  wywołań RPC.
- **Podłącz go do transportu** (`new HttpClient({ url, auth })`),
  aby tokeny przepływały automatycznie; dodaj `createAuthErrorMiddleware`
  dla odświeżania przy błędzie 401.
- **Używaj rzeczywistego `expiresAt`** (poprzez pole
  `context.token.expiresAt` wyniku), aby `autoRefresh` uruchamiał się proaktywnie,
  zamiast powodować jedno nieudane żądanie na cykl.
- **`crossTabSync: { enabled: true }`** — pozostaw włączone, chyba że masz
  konkretny powód, by to wyłączyć.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i localStorage.** Wybierz jeden
  model transportu; mieszane podejścia powodują błędy odświeżania i czyszczenia stanu.
- **Sięganie po `AuthManager` / `setTokens`.** One nie
  istnieją — używaj `AuthenticationClient` + `setAuth` / `clearAuth`.

## Zobacz także {#see-also}

- [Uwierzytelnianie netron-react](./react.md#authentication) — provider Reacta i strażnicy
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Uwierzytelnianie w trybie ciasteczek](../../auth/index.md) — model ciasteczkowy dla zamkniętej platformy
