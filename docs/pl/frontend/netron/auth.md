---
sidebar_position: 7
id: "pl/frontend/netron/auth"
slug: "/pl/docs/frontend/netron/auth"
title: "Klient uwierzytelniania"
description: "AuthenticationClient — przechowywanie tokenów, automatyczne odświeżanie, synchronizacja między kartami, limit czasu bezczynności."
locale: "pl"
canonicalId: "frontend/netron/auth"
canonicalSha256: "ac2e09d3fc88d51f"
---

# Klient uwierzytelniania {#auth-client}

:::info
Aby poznać model autoryzacji obejmujący cały framework (ciągi uprawnień,
ABAC, mostek RLS), zacznij od [Uwierzytelnianie i autoryzacja](../../auth/index.md).
Ta strona jest dokumentacją referencyjną **cyklu życia tokenu** po stronie przeglądarki.
:::

`AuthenticationClient` (z `@omnitron-dev/netron-browser`)
zarządza stanem uwierzytelniania po stronie przeglądarki: gdzie przechowywany jest token,
kiedy go odświeżać, jak propagować logowanie/wylogowanie między kartami oraz
kiedy zakończyć bezczynną sesję po przekroczeniu limitu czasu.

Podłączasz go do klienta transportowego (HTTP lub WebSocket), dzięki czemu każde
wywołanie RPC przenosi token, a odświeżanie uruchamia się automatycznie przy
kodzie 401. W aplikacjach React jest zazwyczaj opakowany przez
[`AuthProvider`](./react.md#authentication) z netron-react — ale klient
działa również samodzielnie.

Zweryfikowano względem `packages/netron-browser/src/auth/`.

## Podłączanie {#wiring}

Przekaż `AuthenticationClient` do klienta transportowego. Klient
dołącza token do każdego żądania, a wbudowane oprogramowanie pośredniczące
`auth-error-handler` odświeża token i ponawia żądanie przy błędzie 401:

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

> `AuthenticationClient` to właściwa klasa — nie ma
> `AuthManager`, `setTokens` ani `clear()`. Używaj `setAuth()` /
> `clearAuth()` / `logout()` oraz `getToken()`.

## Opcje konstruktora {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — wszystkie pola są opcjonalne:

| Opcja | Wartość domyślna | Uwagi |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Instancja `TokenStorage` (zobacz poniżej). **Domyślnie bezpieczne** — pamięć, a nie localStorage. |
| `storageKey` | `'netron_auth_token'` | Udogodnienie: jeśli `storage` zostanie pominięte, ale ustawiono `storageKey`, tworzony jest obiekt `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Planuj odświeżenie przed wygaśnięciem |
| `refreshThreshold` | `5 * 60_000` | Odświeżaj na tyle ms przed `expiresAt` |
| `autoAttach` | `true` | Dołączaj token do wychodzących żądań |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatyczne wylogowanie przy bezczynności |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchronizuj logowanie/wylogowanie między kartami |
| `transport` | — | Strategia transportu tokenu (Bearer / Cookie / Hybrid — zobacz poniżej) |

## Backendy przechowywania {#storage-backends}

`storage` przyjmuje **instancję** `TokenStorage` (nie ciąg znaków).
Z `@omnitron-dev/netron-browser` dostarczane są cztery implementacje:

| Klasa | Przetrwa | Przypadek użycia |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | nic (przeładowanie czyści) | **Domyślna.** Najwyższe bezpieczeństwo; użytkownik uwierzytelnia się ponownie po przeładowaniu |
| `LocalTokenStorage(key?)` | zamknięcie karty + przeładowanie | Długotrwałe sesje; większość aplikacji |
| `SessionTokenStorage(key?)` | zamknięcie karty (na kartę) | „Nie pamiętaj mnie” |
| `NoopTokenStorage` | — | Tryb ciasteczek — przeglądarka przechowuje ciasteczko HttpOnly, nic nie jest zapisywane po stronie klienta |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Interfejs `TokenStorage` obejmuje metody `getToken() / setToken() /
removeToken() / hasToken()` oraz ogólne `getValue() / setValue()
/ removeValue()` (klient zapisuje zserializowany kontekst
obok tokenu). `LocalTokenStorage` i `SessionTokenStorage` działają w trybie
best-effort: błędy zapisu w magazynie (takie jak ograniczenia trybu prywatnego czy
przekroczony limit miejsca) są cicho ignorowane zamiast rzucania wyjątków.

### Transporty tokenów (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Sposób, w jaki token trafia na serwer, jest definiowany przez wymienny
`IClientTokenTransport` (T#176). Przekaż go jako `transport`:

| Transport | Wysyła | Opcje / Zastosowanie |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | nagłówek `Authorization: Bearer <token>` (+ `?token=` w WS) | Domyślny model z tokenem Bearer; przyjmuje `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | nic — ustawia `credentials: 'include'`, aby przeglądarka wysyłała ciasteczko HttpOnly | Uwierzytelnianie w trybie ciasteczek (łącz z `NoopTokenStorage`); przyjmuje `{ credentials? }` |
| `HybridClientTokenTransport` | oba — poświadczenia ciasteczek + nagłówek Bearer | Migracja / tryb podwójny; przyjmuje `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Zastrzeżenie dotyczące odświeżania i wylogowania w trybie ciasteczek"}
W wersji `v0.4.51` wbudowane wywołania `fetch()` z `refreshConfig` i `logoutConfig`
w `AuthenticationClient` **nie** przekazują ustawienia `credentials: 'include'`
z `transport`, a `refreshToken()` natychmiast zwraca `{ success: false, error: 'No refresh token available' }`,
gdy po stronie klienta nie ma obiektu `refreshToken` (co jest zawsze prawdą
w przypadku `NoopTokenStorage`). W trybie ciasteczek HttpOnly wykonuj odświeżanie i wylogowanie
za pomocą jawnego wywołania `fetch(..., { credentials: 'include' })` lub wywołania RPC, a następnie wywołaj
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Kształty tokenów i wyników {#token--result-shapes}

Po uwierzytelnieniu przekazujesz klientowi obiekt `AuthResult` (kształt
zwracany przez zadanie uwierzytelniania na serwerze):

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

`setAuth(result)` jest cichą operacją bez efektu (no-op), jeśli `!result.success || !result.context`;
w przeciwnym razie pobiera token dostępu z `metadata.accessToken`, z zapasowym odczytem
z `metadata.token` oraz `context.metadata.token`, odczytuje `metadata.refreshToken`
i używa `context.token.expiresAt` do proaktywnego odświeżania. Dla samego tokenu (bez
pełnego wyniku) użyj `setToken(token, context?)`: przekazanie pustego ciągu znaków wywołuje
`clearAuth()`, aktualizacje dla tego samego użytkownika zachowują istniejący `refreshToken` i
`sessionId`, a zmiana użytkownika lub nieprzezroczystego tokenu usuwa poprzedni
`refreshToken` i rotuje `sessionId`.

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

Odświeżanie proaktywne (`autoRefresh` + `refreshThreshold`) zabezpiecza przed rozbieżnością zegarów
i wolnymi sieciami; reaktywne oprogramowanie pośredniczące `auth-error-handler`
obsługuje odświeżenie wywołane w trakcie żądania.

### Deduplikacja równoległych żądań i izolacja sesji {#concurrent-request-deduplication}

`refreshToken()` łączy równoległe wywołania tylko wtedy, gdy współdzielą **ten sam
token odświeżania**. Jeśli w trakcie odświeżania nastąpi wylogowanie, podmiana sesji (`setAuth` / `clearAuth`) lub
zmiana tokenu, `AuthenticationClient` przerywa
zastąpione żądanie `fetch` i rozwiązuje obietnice wywołujących starego odświeżenia wynikiem
`{ success: false, error: 'Token refresh superseded' }`.

Każda zmiana sesji zwiększa wartość `auth.getSessionRevision()` (zwykłe
odświeżenia dla tego samego użytkownika nie zmieniają tej rewizji). `HttpClient`, `WebSocketClient`
oraz `createAuthErrorMiddleware` przechwytują `auth:revision` przed wysłaniem
żądania: jeśli sesja zmieni się przed wysłaniem, wywołanie zostaje przerwane błędem
`AbortError` (`'Session changed'`), a przeterminowany kod `401` z poprzedniej sesji
nigdy nie czyści ani nie ponawia żądań w nowszej sesji.

### Obserwowanie zmian zakresu uwierzytelniania (`watchAuthScope`) {#watching-auth-scope-changes}

Użyj `watchAuthScope(auth, onChange)` (eksportowanego z
`@omnitron-dev/netron-browser`), aby wyczyścić stan aplikacji lub pamięci podręcznej, gdy
zmienia się efektywna tożsamość lub zakres uprawnień, bez resetowania przy rutynowych
odświeżeniach tokenu w ramach tego samego zakresu:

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
token.type, token.issuer, token.audience]` i ostrożnie reaguje na
nieprzezroczyste tokeny (bez `sessionId` lub `userId`) lub niepuste `context.metadata`.
`NetronReactClient` i `MultiBackendClient` podłączają `watchAuthScope` automatycznie.

## Synchronizacja między kartami {#cross-tab-sync}

Przy `crossTabSync: { enabled: true }` logowanie / wylogowanie w jednej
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

(`enableCrossTabSync()` / `disableCrossTabSync()` przełączają to w
czasie wykonywania.) Po otrzymaniu zdarzenia synchronizacji między kartami karta odbierająca resetuje swój lokalny stan do
nieuwierzytelnionego przed przywróceniem go z magazynu oraz resetuje licznik bezczynności.
Synchronizacja uwierzytelniania między kartami używa zdarzeń `storage`; osobna funkcja wyboru
lidera WebSocket dla wielu kart nie jest z nią powiązana.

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

Po upływie limitu czasu klient emituje zdarzenie `'inactivity'`, wywołuje
`onInactivity` (jeśli podano), a następnie `clearAuth()`. Zasubskrybuj, aby reagować
w swojej aplikacji:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Subskrypcje zdarzeń {#event-subscriptions}

Subskrybuj za pomocą `on(event, handler)` / anuluj subskrypcję za pomocą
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

`AuthProvider` z netron-react opakowuje cykl życia uwierzytelniania i
udostępnia `useAuth()`. Logowanie odbywa się przez procedurę obsługi
`onLogin` providera; komponenty wywołują `login` / `logout` (zobacz
[sekcję auth netron-react](./react.md#authentication), aby poznać
pełne API providera):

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

`useAuth()` zwraca `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Przekaż istniejący `AuthenticationClient` przez właściwość `client` komponentu `AuthProvider`, gdy
współdzielisz uwierzytelnianie z `NetronReactClient` lub konfigurujesz
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
albo `crossTabSync` (`AuthConfig` przekazuje jedynie `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` oraz `logoutEndpoint`).
`AuthProvider` akceptuje także wywołania zwrotne `onAuthenticated`, `onLogout` oraz `onError`.
Towarzyszące eksporty z `@omnitron-dev/netron-react/auth` obejmują
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` i `<Hide>`.

### Strażnicy tras {#route-guards}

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

`<AuthGuard>` renderuje elementy potomne po uwierzytelnieniu, a w przeciwnym razie stan `fallback` lub
`loading`, i przyjmuje również wbudowane właściwości RBAC/niestandardowe (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` działa
odwrotnie. `<RoleGuard role="…">` oraz `<PermissionGuard permission="…">`
zapewniają dedykowane bramki RBAC. Zwróć uwagę, że `redirectTo` w `AuthGuard` i
`GuestGuard` nawiguje przez `window.location.href = redirectTo` (pełne przeładowanie
strony zamiast nawigacji routera SPA).

### Treści ograniczone rolami {#role-gated-content}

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
dopóki nie jest potrzebne. (W Reactcie preferuj `useAuth().login(values)` —
uruchamia ono `onLogin` providera i wywołuje `setAuth` za Ciebie.)

## Przepływ logowania z WebAuthn / kluczem dostępu (passkey) {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Klienta nie interesuje źródło — `setAuth` zapisuje
wynik w ten sam sposób niezależnie od metody.

## Programowy dostęp do tokenu (zaawansowane) {#programmatic-token-access-advanced}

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

Użyj `auth.setRefreshToken(token, expiresAt?)`, aby bezpośrednio zaktualizować token
odświeżania, i wywołaj `auth.destroy()` przy usuwaniu instancji klienta, aby odłączyć
nasłuchiwacze `window` dla pamięci/aktywności oraz liczniki czasu. Przydatne przy bezpośrednich wywołaniach `fetch`
poza klientem RPC (przesyłanie plików, zewnętrzne pakiety SDK) — scal
`getAuthHeaders()` i `getRequestCredentials()` ze swoim żądaniem.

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

- **Domyślne przechowywanie to pamięć** — bezpieczne domyślnie. Wybieraj
  `LocalTokenStorage` tylko wtedy, gdy potrzebujesz trwałości między
  przeładowaniami, i pamiętaj, że tokeny w localStorage są dostępne
  dla każdego skryptu w ramach tego samego pochodzenia (XSS = przejęcie tokenu).
- **Ciasteczka HttpOnly** są odporne na XSS, ale wymagają ochrony przed
  CSRF — użyj `CookieClientTokenTransport` + `NoopTokenStorage`
  oraz oprogramowania pośredniczącego `csrf` (`createCsrfMiddleware`). Wybierz jeden
  model i trzymaj się go.
- **Nie loguj tokenów.** Nawet na poziomie `debug`.
- **Limit czasu bezczynności** ma znaczenie na komputerach współdzielonych / publicznych —
  domyślnie wynosi 30 min; w panelach administracyjnych utrzymuj go krótkim.
- **Haki rotacji tokenów** (`auth.on('token-refreshed', …)`) pozwalają
  uwidocznić rotację sesji w panelu bezpieczeństwa.

## Dobre praktyki {#best-practices}

- **Jeden `AuthenticationClient` na aplikację**, podpięty zanim zostaną
  wysłane jakiekolwiek wywołania RPC.
- **Podepnij go do warstwy transportu** (`new HttpClient({ url, auth })`),
  aby tokeny były przekazywane automatycznie; dodaj `createAuthErrorMiddleware`
  do odświeżania przy statusie 401.
- **Używaj rzeczywistego `expiresAt`** (poprzez
  `context.token.expiresAt` z wyniku), aby `autoRefresh` uruchamiało się
  proaktywnie zamiast powodować jedno nieudane żądanie na cykl.
- **`crossTabSync: { enabled: true }`**, chyba że masz
  konkretny powód, aby z tego zrezygnować.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i localStorage.** Wybierz jeden
  model transportu; mieszane podejście powoduje błędy przy odświeżaniu i czyszczeniu sesji.
- **Sięganie po `AuthManager` / `setTokens`.** Takie API nie
  istnieje — właściwe elementy to `AuthenticationClient` + `setAuth` / `clearAuth`.

## Zobacz też {#see-also}

- [Uwierzytelnianie w netron-react](./react.md#authentication) — provider React + strażnicy (guards)
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Uwierzytelnianie w trybie ciasteczek](../../auth/index.md) — model ciasteczkowy zamkniętej platformy
