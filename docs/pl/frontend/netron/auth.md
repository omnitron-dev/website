---
sidebar_position: 7
id: "pl/frontend/netron/auth"
slug: "/pl/docs/frontend/netron/auth"
title: "Klient uwierzytelniania"
description: "AuthenticationClient — przechowywanie tokenów, automatyczne odświeżanie, synchronizacja między kartami, limit czasu bezczynności."
locale: "pl"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Klient uwierzytelniania {#auth-client}

:::info
Aby zapoznać się z modelem autoryzacji dla całego frameworka (ciągi uprawnień,
ABAC, mostek RLS), zacznij od sekcji [Uwierzytelnianie i autoryzacja](../../auth/index.md).
Ta strona stanowi dokumentację referencyjną **cyklu życia tokena** po stronie przeglądarki.
:::

`AuthenticationClient` (z pakietu `@omnitron-dev/netron-browser`)
odpowiada za stan uwierzytelniania po stronie przeglądarki: gdzie przechowywany jest token,
kiedy go odświeżać, jak propagować logowanie i wylogowanie między kartami oraz
kiedy zakończyć bezczynną sesję po upływie limitu czasu.

Podłącza się go do klienta transportu (HTTP lub WebSocket), dzięki czemu każde
wywołanie RPC zawiera token, a w przypadku odpowiedzi 401 automatycznie uruchamiane jest odświeżanie.
W aplikacjach React jest on zazwyczaj opakowany przez komponent [`AuthProvider`](./react.md#authentication) z netron-react — jednak klient
działa również samodzielnie.

Zweryfikowano z `packages/netron-browser/src/auth/`.

## Podłączanie {#wiring}

Przekaż `AuthenticationClient` do klienta transportu. Klient
dołącza token do każdego żądania, a wbudowane middleware
`auth-error-handler` odświeża token i ponawia żądanie po błędzie 401:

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

> `AuthenticationClient` to właściwa klasa — nie ma klasy
> `AuthManager`, metody `setTokens` ani `clear()`. Używaj `setAuth()` /
> `clearAuth()` / `logout()` oraz `getToken()`.

## Opcje konstruktora {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — wszystkie pola są opcjonalne:

| Opcja | Domyślnie | Uwagi |
| ----- | --------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Instancja `TokenStorage` (patrz niżej). **Domyślnie bezpieczne (secure-by-default)** — pamięć operacyjna, a nie localStorage. |
| `storageKey` | `'netron_auth_token'` | Udogodnienie: jeśli pominięto `storage`, ale ustawiono `storageKey`, tworzona jest instancja `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Planowanie odświeżenia przed wygaśnięciem tokena |
| `refreshThreshold` | `5 * 60_000` | Odświeżenie tyle milisekund przed `expiresAt` |
| `autoAttach` | `true` | Dołączanie tokena do wychodzących żądań |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Automatyczne wylogowanie przy bezczynności |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Synchronizacja logowania/wylogowania między kartami |
| `transport` | — | Strategia transportu tokena (Bearer / Cookie / Hybrid — patrz niżej) |

## Mechanizmy przechowywania {#storage-backends}

`storage` przyjmuje **instancję** `TokenStorage` (nie ciąg znaków).
Pakiet `@omnitron-dev/netron-browser` dostarcza cztery implementacje:

| Klasa | Przetrwa | Przypadek użycia |
| ----- | -------- | ---------------- |
| `MemoryTokenStorage` | nic (przeładowanie czyści dane) | **Domyślna.** Najwyższe bezpieczeństwo; użytkownik uwierzytelnia się ponownie po odświeżeniu strony |
| `LocalTokenStorage(key?)` | zamknięcie karty + przeładowanie | Długotrwałe sesje; większość aplikacji |
| `SessionTokenStorage(key?)` | zamknięcie karty (w obrębie karty) | Tryb bez „Zapamiętaj mnie” |
| `NoopTokenStorage` | — | Tryb ciasteczek (cookie-mode) — przeglądarka przechowuje ciasteczko HttpOnly, nic nie jest zapisywane po stronie klienta |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Interfejs `TokenStorage` obejmuje metody `getToken() / setToken() /
removeToken() / hasToken()` oraz generyczne `getValue() / setValue()
/ removeValue()` (klient zapisuje zserializowany kontekst
obok tokena).

### Transporty tokenów (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Sposób dostarczania tokena do serwera określa wymienny interfejs
`IClientTokenTransport` (T#176). Przekaż jego implementację jako `transport`:

| Transport | Wysyła | Zastosowanie |
| --------- | ------ | ------------ |
| `BearerClientTokenTransport` | nagłówek `Authorization: Bearer <token>` (+ `?token=` dla WS) | Domyślny model z tokenem Bearer |
| `CookieClientTokenTransport` | nic — ustawia `credentials: 'include'`, aby przeglądarka wysyłała ciasteczko HttpOnly | Uwierzytelnianie oparte na ciasteczkach (w parze z `NoopTokenStorage`) |
| `HybridClientTokenTransport` | oba — poświadczenia z ciasteczka + nagłówek Bearer | Migracja / tryb hybrydowy |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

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

Metoda `setAuth(result)` odczytuje token dostępu z pola
`metadata.accessToken`, a token odświeżania z `metadata.refreshToken`, oraz używa
`context.token.expiresAt` do proaktywnego odświeżania. Dla samego tokena (bez pełnego wyniku) użyj
`setToken(token, context?)`.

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

Odświeżanie proaktywne (`autoRefresh` + `refreshThreshold`) radzi sobie z rozbieżnością zegarów
i wolnymi łączami; reaktywne middleware `auth-error-handler`
obsługuje sytuacje, gdy token wygaśnie w trakcie wykonywania żądania.

### Deduplikacja równoczesnych żądań {#concurrent-request-deduplication}

`refreshToken()` łączy równoczesne wywołania za pomocą jednej współdzielonej obietnicy
`refreshPromise` — wiele żądań, które jednocześnie otrzymają odpowiedź 401,
współdzieli jedno wywołanie odświeżenia zamiast wysyłać osobne zapytania do punktu końcowego.

## Synchronizacja między kartami {#cross-tab-sync}

Gdy opcja `crossTabSync: { enabled: true }` jest włączona, logowanie i wylogowanie w jednej
karcie propaguje się do pozostałych za pomocą zdarzenia `storage` (klient
zapisuje wpis pod kluczem `crossTabSync.syncKey`):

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

(Metody `enableCrossTabSync()` / `disableCrossTabSync()` przełączają tę funkcję w
czasie działania.) Synchronizacja uwierzytelniania między kartami używa zdarzeń `storage`; osobna
funkcja wyboru lidera WebSocket dla wielu kart nie jest z nią powiązana.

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
`onInactivity` (jeśli zostało przekazane), a następnie `clearAuth()`. Zasubskrybuj zdarzenie, aby zareagować
w swojej aplikacji:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Subskrypcja zdarzeń {#event-subscriptions}

Subskrybuj za pomocą `on(event, handler)` / odsubskrybuj przez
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

Komponent `AuthProvider` z netron-react opakowuje cykl życia uwierzytelniania i
udostępnia hook `useAuth()`. Logowanie odbywa się przez handler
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

`<AuthGuard>` renderuje komponenty potomne, gdy użytkownik jest uwierzytelniony, w przeciwnym razie wyświetla
`fallback` (oraz może użyć `redirectTo`); `<GuestGuard>` działa odwrotnie.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` kontrolują dostęp
na podstawie RBAC.

### Treści zależne od ról {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` sprawdza tablicę `roles` w kontekście; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` obsługują warianty z wieloma rolami.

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

Dwuetapowy przepływ ukrywa pole 2FA w formularzu hasła,
dopóki nie jest potrzebne. (W Reactcie preferuj `useAuth().login(values)` —
uruchamia ono `onLogin` providera i wywołuje `setAuth` za Ciebie.)

## Przepływ logowania z WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Klient nie przejmuje się źródłem uwierzytelnienia — `setAuth` zapisuje
wynik w ten sam sposób niezależnie od wybranej metody.

## Programowy dostęp do tokena (zaawansowane) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Przydatne przy bezpośrednich wywołaniach `fetch` poza klientem RPC (przesyłanie
plików, zewnętrzne SDK) — wystarczy dołączyć `getAuthHeaders()` do swojego
żądania.

## Niestandardowe odświeżanie {#custom-refresh}

Opcja `refreshConfig` kształtuje żądanie odświeżenia — użyj `buildBody` /
`headers` / `method`, gdy odświeżanie nie jest zwykłym żądaniem
`POST { refreshToken }`:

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

## Kwestie bezpieczeństwa {#security-considerations}

- **Domyślnym magazynem jest pamięć operacyjna** — bezpieczne domyślnie. Wybieraj
  `LocalTokenStorage` tylko wtedy, gdy potrzebujesz zachowania sesji między
  przeładowaniami, i pamiętaj, że tokeny w localStorage są dostępne
  dla każdego skryptu w tej samej domenie (XSS = przejęcie tokena).
- **Ciasteczka HttpOnly** są odporne na XSS, ale wymagają ochrony przed
  CSRF — użyj `CookieClientTokenTransport` + `NoopTokenStorage`
  oraz middleware `csrf` (`createCsrfMiddleware`). Wybierz jeden
  model i konsekwentnie się go trzymaj.
- **Nie loguj tokenów.** Nawet na poziomie `debug`.
- **Limit czasu bezczynności** ma znaczenie na komputerach współdzielonych lub publicznych —
  domyślnie 30 min; w panelach administracyjnych ustaw krótszy czas.
- **Hooki rotacji tokenów** (`auth.on('token-refreshed', …)`) pozwalają
  rejestrować odświeżanie sesji w panelu bezpieczeństwa.

## Dobre praktyki {#best-practices}

- **Jeden `AuthenticationClient` na aplikację**, podłączony przed wykonaniem jakichkolwiek
  wywołań RPC.
- **Podłącz go do transportu** (`new HttpClient({ url, auth })`),
  aby tokeny były przesyłane automatycznie; dodaj `createAuthErrorMiddleware`
  dla odświeżania po błędzie 401.
- **Używaj rzeczywistej wartości `expiresAt`** (poprzez pole wyniku
  `context.token.expiresAt`), aby `autoRefresh` uruchamiało się proaktywnie
  zamiast dopuszczać do jednego nieudanego żądania w każdym cyklu.
- **`crossTabSync: { enabled: true }`**, chyba że masz
  konkretny powód, by z tego zrezygnować.

## Antywzorce {#anti-patterns}

- **Przechowywanie tokenów jednocześnie w ciasteczkach i localStorage.** Wybierz jeden
  model transportu; mieszane podejścia powodują błędy przy odświeżaniu i czyszczeniu sesji.
- **Sięganie po `AuthManager` / `setTokens`.** One nie
  istnieją — właściwe API to `AuthenticationClient` + `setAuth` / `clearAuth`.

## Zobacz także {#see-also}

- [Uwierzytelnianie w netron-react](./react.md#authentication) — provider i strażnicy tras dla Reacta
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Uwierzytelnianie w trybie ciasteczek](../../auth/index.md) — model ciasteczkowy zamkniętej platformy
