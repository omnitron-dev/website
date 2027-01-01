---
sidebar_position: 7
id: "pl/frontend/netron/auth"
slug: "/pl/docs/frontend/netron/auth"
title: "Klient uwierzytelniania"
description: "AuthenticationClient — przechowywanie tokenów, automatyczne odświeżanie, synchronizacja między kartami, limit czasu bezczynności."
locale: "pl"
canonicalId: "frontend/netron/auth"
canonicalSha256: "d1d4e9953aa810c5"
---

# Klient uwierzytelniania {#auth-client}

:::info
Opis modelu autoryzacji dla całego frameworka (ciągi uprawnień,
ABAC, mostek RLS) znajduje się w sekcji [Uwierzytelnianie i autoryzacja](../../auth/index.md).
Ta strona jest dokumentacją referencyjną **cyklu życia tokena** po stronie przeglądarki.
:::

`AuthenticationClient` (z pakietu `@omnitron-dev/netron-browser`)
zarządza stanem uwierzytelniania po stronie przeglądarki: miejscem przechowywania tokena,
momentem jego odświeżania, propagowaniem logowania i wylogowania między kartami oraz
wygaszaniem nieaktywnej sesji.

Podłącza się go do klienta transportowego (HTTP lub WebSocket), dzięki czemu każde
wywołanie RPC zawiera token, a w przypadku odpowiedzi 401 automatycznie uruchamia się
odświeżanie. W aplikacjach React jest on zwykle opakowany przez komponent
[`AuthProvider`](./react.md#authentication) z pakietu netron-react — ale klient
działa także samodzielnie.

Zweryfikowano względem `packages/netron-browser/src/auth/`.

## Podłączenie {#wiring}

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

> `AuthenticationClient` to właściwa klasa — nie istnieje
> `AuthManager`, `setTokens` ani `clear()`. Używaj `setAuth()` /
> `clearAuth()` / `logout()` oraz `getToken()`.

## Opcje konstruktora {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — wszystkie pola są opcjonalne:

| Opcja | Wartość domyślna | Uwagi |
| ----- | ---------------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Instancja `TokenStorage` (patrz niżej). **Domyślnie bezpieczna** — pamięć operacyjna, nie localStorage. |
| `storageKey` | `'netron_auth_token'` | Udogodnienie: jeśli `storage` pominięto, ale ustawiono `storageKey`, tworzony jest `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Planuje odświeżenie przed wygaśnięciem |
| `refreshThreshold` | `5 * 60_000` | Odświeża tyle milisekund przed `expiresAt` |
| `autoAttach` | `true` | Dołącza token do wychodzących żądań |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatyczne wylogowanie przy bezczynności |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchronizuje logowanie/wylogowanie między kartami |
| `transport` | — | Strategia transportu tokena (Bearer / Cookie / Hybrid — patrz niżej) |

## Mechanizmy przechowywania {#storage-backends}

Opcja `storage` przyjmuje **instancję** `TokenStorage` (nie ciąg znaków).
Pakiet `@omnitron-dev/netron-browser` dostarcza cztery implementacje:

| Klasa | Przetrwa | Przypadek użycia |
| ----- | -------- | ---------------- |
| `MemoryTokenStorage` | nic (przeładowanie czyści) | **Domyślna.** Najwyższe bezpieczeństwo; użytkownik uwierzytelnia się ponownie po przeładowaniu |
| `LocalTokenStorage(key?)` | zamknięcie karty + przeładowanie | Długotrwałe sesje; większość aplikacji |
| `SessionTokenStorage(key?)` | zamknięcie karty (na kartę) | Opcja „Nie zapamiętuj mnie” |
| `NoopTokenStorage` | — | Tryb cookie — przeglądarka przechowuje ciasteczko HttpOnly, nic nie jest zapisywane po stronie klienta |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Interfejs `TokenStorage` udostępnia metody `getToken() / setToken() /
removeToken() / hasToken()` oraz ogólne `getValue() / setValue()
/ removeValue()` (klient zapisuje zserializowany kontekst
obok tokena). `LocalTokenStorage` i `SessionTokenStorage` działają w trybie
best-effort: błędy zapisu (takie jak ograniczenia trybu prywatnego czy
przekroczony limit miejsca) są po cichu ignorowane zamiast rzucania wyjątku.

### Transporty tokenów (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Sposób dostarczania tokena do serwera realizuje wymienny interfejs
`IClientTokenTransport` (T#176). Przekaż jego instancję jako `transport`:

| Transport | Wysyła | Opcje / Zastosowanie |
| --------- | ------ | -------------------- |
| `BearerClientTokenTransport` | Nagłówek `Authorization: Bearer <token>` (+ `?token=` w WS) | Domyślny model tokena bearer; przyjmuje `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | nic — ustawia `credentials: 'include'`, aby przeglądarka wysyłała ciasteczko HttpOnly | Uwierzytelnianie w trybie cookie (w parze z `NoopTokenStorage`); przyjmuje `{ credentials? }` |
| `HybridClientTokenTransport` | oba — poświadczenia cookie + nagłówek bearer | Migracja / tryb podwójny; przyjmuje `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Zastrzeżenie dotyczące odświeżania i wylogowania w trybie cookie"}
W wersji `v0.4.45` wbudowane wywołania `fetch()` z `refreshConfig` i `logoutConfig`
w `AuthenticationClient` **nie** przekazują opcji `credentials: 'include'` z `transport`,
a metoda `refreshToken()` natychmiast zwraca `{ success: false, error: 'No refresh token available' }`,
gdy po stronie klienta nie ma `refreshToken` (co zawsze ma miejsce przy użyciu
`NoopTokenStorage`). W trybie ciasteczek HttpOnly wykonuj odświeżanie i wylogowanie
przez jawne wywołanie `fetch(..., { credentials: 'include' })` lub RPC, a następnie wywołaj
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Struktura tokenów i wyników {#token--result-shapes}

Po uwierzytelnieniu przekazujesz klientowi obiekt `AuthResult` (strukturę
zwracaną przez zadanie uwierzytelniania po stronie serwera):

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

`setAuth(result)` nie wykonuje żadnej operacji, jeśli `!result.success || !result.context`;
w przeciwnym razie pobiera token dostępu z `metadata.accessToken`, z fallbackiem
do `metadata.token` i `context.metadata.token`, odczytuje `metadata.refreshToken`
oraz używa `context.token.expiresAt` do proaktywnego odświeżania. Dla samego tokena (bez
pełnego wyniku) użyj `setToken(token, context?)`: przekazanie pustego ciągu znaków wywołuje
`clearAuth()`, aktualizacje dla tego samego użytkownika zachowują istniejący `refreshToken` i
`sessionId`, natomiast zmiana użytkownika lub nieprzezroczysty token odrzuca poprzedni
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

Proaktywne odświeżanie (`autoRefresh` + `refreshThreshold`) zabezpiecza przed rozbieżnością zegarów
i wolnymi sieciami; reaktywne oprogramowanie pośredniczące `auth-error-handler`
obsługuje odświeżenie uruchomione w trakcie trwania żądania.

### Deduplikacja współbieżnych żądań i izolacja sesji {#concurrent-request-deduplication}

`refreshToken()` łączy współbieżne wywołania tylko wtedy, gdy współdzielą **ten sam
token odświeżania**. Jeśli w trakcie trwającego odświeżania nastąpi wylogowanie, zastąpienie sesji (`setAuth` / `clearAuth`) lub zmiana
tokena, `AuthenticationClient` przerywa
zastąpione wywołanie `fetch` i rozwiązuje obietnice wywołujących stare odświeżanie z wynikiem
`{ success: false, error: 'Token refresh superseded' }`.

Każda zmiana sesji zwiększa licznik `auth.getSessionRevision()` (zwykłe
odświeżenia dla tego samego użytkownika nie zmieniają rewizji). `HttpClient`, `WebSocketClient`
oraz `createAuthErrorMiddleware` przechwytują `auth:revision` przed wysłaniem
żądania: jeśli sesja zmieni się przed wysłaniem, wywołanie zostaje przerwane z błędem
`AbortError` (`'Session changed'`), a nieaktualne `401` z poprzedniej sesji
nigdy nie wyczyści nowej sesji ani nie ponowi w niej żądania.

### Obserwowanie zmian zakresu uwierzytelniania (`watchAuthScope`) {#watching-auth-scope-changes}

Użyj `watchAuthScope(auth, onChange)` (eksportowanej z
`@omnitron-dev/netron-browser`), aby wyczyścić stan aplikacji lub pamięci podręcznej, gdy zmieni się
efektywna tożsamość lub zakres uprawnień, bez resetowania przy rutynowych odświeżeniach tokena w tym samym zakresie:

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
nieprzezroczystych tokenów (bez `sessionId` lub `userId`) albo niepustego `context.metadata`.
`NetronReactClient` oraz `MultiBackendClient` podłączają `watchAuthScope` automatycznie.

## Synchronizacja między kartami {#cross-tab-sync}

Gdy `crossTabSync: { enabled: true }`, logowanie i wylogowanie w jednej
karcie propaguje się do pozostałych za pomocą zdarzenia `storage` (klient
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

(`enableCrossTabSync()` / `disableCrossTabSync()` przełączają tę funkcję w czasie
działania.) Po otrzymaniu zdarzenia synchronizacji między kartami odbierająca karta resetuje swój lokalny stan do
nieuwierzytelnionego przed przywróceniem z pamięci oraz zeruje licznik bezczynności.
Synchronizacja uwierzytelniania między kartami używa zdarzeń `storage`; osobna funkcja wyboru lidera WebSocket dla wielu kart
nie jest z nią powiązana.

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

Po upływie limitu czasu klient emituje `'inactivity'`, wywołuje
`onInactivity` (jeśli podano), a następnie `clearAuth()`. Zasubskrybuj zdarzenie, aby zareagować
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

Komponent `AuthProvider` z pakietu netron-react opakowuje cykl życia uwierzytelniania i
udostępnia hook `useAuth()`. Logowanie przebiega przez procedurę
`onLogin` providera; komponenty wywołują `login` / `logout` (zobacz
[sekcję uwierzytelniania netron-react](./react.md#authentication), aby poznać
pełne API providera):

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

`useAuth()` zwraca `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Przekaż istniejącą instancję `AuthenticationClient` przez właściwość `client` komponentu `AuthProvider`, gdy
współdzielisz uwierzytelnianie z `NetronReactClient` lub gdy konfigurujesz
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
albo `crossTabSync` (`AuthConfig` przekazuje tylko `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` oraz `logoutEndpoint`).
`AuthProvider` akceptuje również wywołania zwrotne `onAuthenticated`, `onLogout` i `onError`.
Towarzyszące eksporty z `@omnitron-dev/netron-react/auth` obejmują
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` oraz `<Hide>`.

### Ochrona tras {#route-guards}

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

`<AuthGuard>` renderuje potomków po uwierzytelnieniu, w przeciwnym razie stan `fallback` lub
`loading`, a ponadto akceptuje wbudowane właściwości RBAC/niestandardowe (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` jest
jego odwrotnością. `<RoleGuard role="…">` i `<PermissionGuard permission="…">`
zapewniają dedykowane bramki RBAC. Zwróć uwagę, że `redirectTo` w `AuthGuard` i
`GuestGuard` wykonuje nawigację przez `window.location.href = redirectTo` (pełne
przeładowanie strony zamiast nawigacji routera SPA).

### Treści ograniczone rolami {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` sprawdza `roles` w kontekście; `hasAnyRole(roles)`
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

## Przepływ logowania z WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Dla klienta źródło nie ma znaczenia — `setAuth` zapisuje
wynik w ten sam sposób niezależnie od metody.

## Programowy dostęp do tokena (zaawansowane) {#programmatic-token-access-advanced}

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
odświeżania, i wywołaj `auth.destroy()` przy zwalnianiu instancji klienta, aby odłączyć
jego nasłuchiwacze zdarzeń storage/aktywności w `window` oraz timery. Przydatne przy bezpośrednich wywołaniach `fetch`
poza klientem RPC (przesyłanie plików, zewnętrzne pakiety SDK) — dołącz
`getAuthHeaders()` oraz `getRequestCredentials()` do swojego żądania.

## Niestandardowe odświeżanie {#custom-refresh}

`refreshConfig` kształtuje żądanie odświeżenia — użyj `buildBody` /
`headers` / `method`, gdy odświeżanie nie jest zwykłym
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

## Kwestie bezpieczeństwa {#security-considerations}

- **Domyślną pamięcią jest pamięć operacyjna** — bezpiecznie domyślnie. Wybieraj
  `LocalTokenStorage` tylko wtedy, gdy potrzebujesz trwałości między
  przeładowaniami, i miej świadomość, że tokeny w localStorage są dostępne
  dla każdego skryptu w obrębie origin (XSS = przejęcie tokena).
- **Ciasteczka HttpOnly** są odporne na XSS, ale wymagają ochrony przed
  CSRF — użyj `CookieClientTokenTransport` + `NoopTokenStorage`
  oraz oprogramowania pośredniczącego `csrf` (`createCsrfMiddleware`). Wybierz jeden
  model i konsekwentnie się go trzymaj.
- **Nie loguj tokenów.** Nawet na poziomie `debug`.
- **Limit czasu bezczynności** ma znaczenie na komputerach współdzielonych / publicznych —
  domyślnie wynosi 30 min; w panelach administracyjnych utrzymuj go krótki.
- **Haki rotacji tokenów** (`auth.on('token-refreshed', …)`) mogą
  ujawniać rotację sesji w panelu bezpieczeństwa.

## Dobre praktyki {#best-practices}

- **Jeden `AuthenticationClient` na aplikację**, podłączony zanim wykonają się jakiekolwiek wywołania RPC.
- **Podłącz go do transportu** (`new HttpClient({ url, auth })`), aby tokeny były przekazywane automatycznie; dodaj `createAuthErrorMiddleware` do odświeżania przy błędzie 401.
- **Używaj rzeczywistego `expiresAt`** (przez `context.token.expiresAt` z wyniku), aby `autoRefresh` uruchamiało się proaktywnie zamiast powodować jedno nieudane żądanie na cykl.
- **`crossTabSync: { enabled: true }`**, chyba że masz konkretny powód, aby z tego zrezygnować.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów zarówno w plikach cookie, jak i w localStorage.** Wybierz jeden model transportu; mieszanie podejść powoduje błędy przy odświeżaniu i czyszczeniu.
- **Sięganie po `AuthManager` / `setTokens`.** Nie istnieją — zamiast tego używa się `AuthenticationClient` oraz `setAuth` / `clearAuth`.

## Zobacz też {#see-also}

- [Uwierzytelnianie w netron-react](./react.md#authentication) — provider i strażnicy dla Reacta
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Uwierzytelnianie w trybie cookie](../../auth/index.md) — model oparty na plikach cookie dla platformy zamkniętej
