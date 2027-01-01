---
sidebar_position: 7
id: "uk/frontend/netron/auth"
slug: "/uk/docs/frontend/netron/auth"
title: "Клієнт автентифікації"
description: "AuthenticationClient — зберігання токенів, автоматичне оновлення, синхронізація між вкладками, таймаут неактивності."
locale: "uk"
canonicalId: "frontend/netron/auth"
canonicalSha256: "d1d4e9953aa810c5"
---

# Клієнт автентифікації {#auth-client}

:::info
Щоб ознайомитися з моделлю авторизації на рівні всього фреймворку (рядки дозволів,
ABAC, міст RLS), почніть із розділу [Автентифікація та авторизація](../../auth/index.md).
Ця сторінка є довідником із **життєвого циклу токенів** на боці браузера.
:::

`AuthenticationClient` (із `@omnitron-dev/netron-browser`)
відповідає за стан автентифікації на боці браузера: де зберігається токен,
коли його оновлювати, як поширювати вхід/вихід між вкладками та
коли завершувати неактивну сесію за таймаутом.

Ви приєднуєте його до транспортного клієнта (HTTP або WebSocket), щоб кожен
RPC-виклик передавав токен, а оновлення запускалося автоматично у відповідь на
401. У React-застосунках його зазвичай обгортає
[`AuthProvider`](./react.md#authentication) із netron-react — проте клієнт
працює й автономно.

Перевірено відповідно до `packages/netron-browser/src/auth/`.

## Підключення {#wiring}

Передайте `AuthenticationClient` у транспортний клієнт. Клієнт
додає токен до кожного запиту, а вбудоване проміжне ПЗ
`auth-error-handler` оновлює токен і повторює запит у разі 401:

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

> `AuthenticationClient` — це реальний клас; тут немає
> `AuthManager`, `setTokens` або `clear()`. Використовуйте `setAuth()` /
> `clearAuth()` / `logout()` та `getToken()`.

## Параметри конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — усі поля необов'язкові:

| Параметр | Типово | Примітки |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Екземпляр `TokenStorage` (див. нижче). **Безпечний типово** — пам'ять, а не localStorage. |
| `storageKey` | `'netron_auth_token'` | Для зручності: якщо `storage` не задано, але встановлено `storageKey`, створюється `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Планувати оновлення до завершення строку дії |
| `refreshThreshold` | `5 * 60_000` | За скільки мс до `expiresAt` виконувати оновлення |
| `autoAttach` | `true` | Додавати токен до вихідних запитів |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автоматичний вихід у разі бездіяльності |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронізувати вхід/вихід між вкладками |
| `transport` | — | Стратегія транспорту токенів (Bearer / Cookie / Hybrid — див. нижче) |

## Бекенди зберігання {#storage-backends}

`storage` приймає **екземпляр** `TokenStorage` (не рядок).
Із пакета `@omnitron-dev/netron-browser` постачаються чотири реалізації:

| Клас | Що переживає | Сценарій використання |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | нічого (перезавантаження очищає) | **Типово.** Найвища безпека; користувач проходить автентифікацію повторно після перезавантаження |
| `LocalTokenStorage(key?)` | закриття вкладки + перезавантаження | Тривалі сесії; більшість застосунків |
| `SessionTokenStorage(key?)` | закриття вкладки (окремо для кожної вкладки) | Режим «не запам'ятовувати мене» |
| `NoopTokenStorage` | — | Режим cookie — браузер зберігає HttpOnly cookie, на боці клієнта нічого не зберігається |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Інтерфейс `TokenStorage` містить `getToken() / setToken() /
removeToken() / hasToken()`, а також узагальнені `getValue() / setValue()
/ removeValue()` (клієнт зберігає серіалізований контекст
поруч із токеном). `LocalTokenStorage` і `SessionTokenStorage` працюють
за принципом best-effort: помилки запису до сховища (наприклад, обмеження приватного режиму браузера або
перевищення квоти) тихо ігноруються замість викидання винятку.

### Транспорти токенів (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Спосіб доставлення токена на сервер визначається змінним компонентом
`IClientTokenTransport` (T#176). Передайте потрібний екземпляр у `transport`:

| Транспорт | Надсилає | Параметри / використання |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | Заголовок `Authorization: Bearer <token>` (+ `?token=` у WS) | Типова модель bearer-токена; приймає `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | нічого — встановлює `credentials: 'include'`, щоб браузер надсилав HttpOnly cookie | Автентифікація в режимі cookie (використовуйте разом із `NoopTokenStorage`); приймає `{ credentials? }` |
| `HybridClientTokenTransport` | обидва — облікові дані cookie + заголовок bearer | Міграція / подвійний режим; приймає `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Застереження щодо оновлення та виходу в режимі cookie"}
У версії `v0.4.45` вбудовані виклики `fetch()` у `refreshConfig` та `logoutConfig`
компонента `AuthenticationClient` **не** передають `credentials: 'include'` із `transport`,
а `refreshToken()` одразу повертає `{ success: false, error: 'No refresh token available' }`,
якщо на боці клієнта відсутній `refreshToken` (що завжди так у разі використання
`NoopTokenStorage`). У режимі HttpOnly-cookie виконуйте оновлення та вихід через
явний виклик `fetch(..., { credentials: 'include' })` або RPC-виклик, а потім викликайте
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Форми токенів і результатів {#token--result-shapes}

Після автентифікації ви передаєте клієнту `AuthResult` (форму,
яку повертає завдання автентифікації на вашому сервері):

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

`setAuth(result)` тихо нічого не робить, якщо `!result.success || !result.context`;
інакше він отримує токен доступу з `metadata.accessToken`, а за його відсутності —
з `metadata.token` та `context.metadata.token`, зчитує `metadata.refreshToken`
і використовує `context.token.expiresAt` для проактивного оновлення. Для «голого» токена (без
повного результату) використовуйте `setToken(token, context?)`: передавання порожнього рядка викликає
`clearAuth()`, оновлення в межах того самого користувача зберігають наявні `refreshToken` і
`sessionId`, а зміна користувача або непрозорий токен скидають попередній
`refreshToken` і виконують ротацію `sessionId`.

## Потік автоматичного оновлення {#auto-refresh-flow}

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

Проактивне оновлення (`autoRefresh` + `refreshThreshold`) компенсує розбіжність годинників
і повільні мережі; реактивне проміжне ПЗ `auth-error-handler`
перехоплює випадки, коли оновлення спрацювало посеред запиту.

### Дедуплікація одночасних запитів та ізоляція сесій {#concurrent-request-deduplication}

`refreshToken()` об'єднує одночасні виклики лише тоді, коли вони використовують той **самий
refresh-токен**. Якщо під час виконання оновлення відбувається вихід, заміна сесії (`setAuth` / `clearAuth`) або
зміна токена, `AuthenticationClient` перериває
застарілий `fetch` і завершує виклики попереднього оновлення з результатом
`{ success: false, error: 'Token refresh superseded' }`.

Кожен перехід сесії збільшує `auth.getSessionRevision()` (звичайні
оновлення того самого користувача залишають ревізію незмінною). `HttpClient`, `WebSocketClient`
і `createAuthErrorMiddleware` фіксують `auth:revision` перед відправленням
запиту: якщо сесія змінюється до надсилання, виклик переривається з
`AbortError` (`'Session changed'`), а застаріла відповідь `401` від попередньої сесії
ніколи не очищає новішу сесію і не повторює в ній запит.

### Відстеження змін області дії автентифікації (`watchAuthScope`) {#watching-auth-scope-changes}

Використовуйте `watchAuthScope(auth, onChange)` (експортується з
`@omnitron-dev/netron-browser`), щоб очищати стан застосунку або кешу, коли змінюється
чинна ідентичність чи обсяг прав, не скидаючи стан під час звичайних оновлень токена
в тій самій області дії:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` підписується на `'authenticated'`, `'unauthenticated'` і
`'cross-tab-sync'`, порівнює `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` і консервативно спрацьовує на
непрозорих токенах (без `sessionId` або `userId`) чи непорожньому `context.metadata`.
`NetronReactClient` і `MultiBackendClient` підключають `watchAuthScope` автоматично.

## Синхронізація між вкладками {#cross-tab-sync}

За `crossTabSync: { enabled: true }` вхід і вихід в одній
вкладці поширюються на інші через подію сховища `storage` (клієнт
записує запис у `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` перемикають її під час
виконання.) Під час події міжвкладкової синхронізації вкладка-отримувач скидає свій локальний стан до
неавтентифікованого перед відновленням зі сховища та скидає таймер неактивності.
Міжвкладкова синхронізація автентифікації використовує події `storage`; окрема функція вибору
лідера WebSocket для кількох вкладок із цим не пов'язана.

## Таймаут неактивності {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Коли таймаут спливає, клієнт генерує подію `'inactivity'`, викликає
`onInactivity` (якщо передано), а потім `clearAuth()`. Підпишіться, щоб реагувати
у вашому застосунку:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Підписка на події {#event-subscriptions}

Підписуйтеся за допомогою `on(event, handler)` / відписуйтеся за допомогою
`off(event, handler)`. Шість типів подій:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Інтеграція з React {#react-integration}

`AuthProvider` із пакета netron-react обгортає життєвий цикл автентифікації та
надає `useAuth()`. Вхід виконується через обробник провайдера
`onLogin`; компоненти викликають `login` / `logout` (повний API провайдера
див. у [розділі автентифікації netron-react](./react.md#authentication)):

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

`useAuth()` повертає `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Передавайте наявний `AuthenticationClient` через пропс `client` компонента `AuthProvider`, коли
ділите автентифікацію з `NetronReactClient` або коли налаштовуєте
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
чи `crossTabSync` (`AuthConfig` передає лише `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` і `logoutEndpoint`).
`AuthProvider` також приймає колбеки `onAuthenticated`, `onLogout` і `onError`.
Супутні експорти з `@omnitron-dev/netron-react/auth` включають
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` і `<Hide>`.

### Захисники маршрутів {#route-guards}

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

`<AuthGuard>` рендерить дочірні елементи, якщо користувач автентифікований, інакше — свій стан `fallback` або
`loading`, а також приймає вбудовані RBAC/користувацькі пропси (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` є
протилежним за дією. `<RoleGuard role="…">` та `<PermissionGuard permission="…">`
надають спеціалізовані RBAC-обмежувачі. Зверніть увагу, що `redirectTo` в `AuthGuard` і
`GuestGuard` виконує перехід через `window.location.href = redirectTo` (повне
перезавантаження сторінки замість навігації роутером SPA).

### Контент із доступом за ролями {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` перевіряє `roles` у контексті; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` покривають випадки з масивами.

## Сценарій входу з 2FA {#sign-in-flow-with-2fa}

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

Двоетапний процес не показує поле введення 2FA у формі пароля,
доки воно не знадобиться. (У React віддавайте перевагу `useAuth().login(values)` —
він запускає `onLogin` провайдера та викликає `setAuth` за вас.)

## Сценарій входу через WebAuthn / ключ доступу {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Клієнту байдуже до джерела — `setAuth` зберігає
результат однаково, незалежно від методу.

## Програмний доступ до токена (для досвідчених) {#programmatic-token-access-advanced}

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

Використовуйте `auth.setRefreshToken(token, expiresAt?)`, щоб безпосередньо оновити refresh-токен,
і викликайте `auth.destroy()` під час вивільнення екземпляра клієнта, щоб від'єднати
його слухачі сховища/активності на `window` і таймери. Корисно для прямих викликів `fetch`
поза межами RPC-клієнта (завантаження файлів, сторонні SDK) — додавайте
`getAuthHeaders()` і `getRequestCredentials()` до вашого запиту.

## Користувацьке оновлення {#custom-refresh}

`refreshConfig` формує запит на оновлення — використовуйте `buildBody` /
`headers` / `method`, коли оновлення не є звичайним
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

## Міркування щодо безпеки {#security-considerations}

- **Типове сховище — пам'ять** — безпека закладена типово. Перемикайтеся на
  `LocalTokenStorage` лише тоді, коли потрібне збереження між
  перезавантаженнями, і враховуйте, що токени в localStorage доступні
  будь-якому скрипту на тому самому джерелі (XSS = компрометація токена).
- **HttpOnly cookie** захищені від XSS, але потребують захисту від
  CSRF — використовуйте `CookieClientTokenTransport` + `NoopTokenStorage`
  і проміжне ПЗ `csrf` (`createCsrfMiddleware`). Оберіть одну
  модель і дотримуйтеся її.
- **Не логуйте токени.** Навіть на рівні `debug`.
- **Таймаут неактивності** важливий для спільних / публічних комп'ютерів —
  типово це 30 хв; для адміністративних інтерфейсів робіть його коротким.
- **Хуки ротації токенів** (`auth.on('token-refreshed', …)`) дозволяють
  відображати ротацію сесій на панелі безпеки.

## Найкращі практики {#best-practices}

- **Один `AuthenticationClient` на застосунок**, підключений до
  виконання будь-яких RPC-викликів.
- **Прив’яжіть його до транспорту** (`new HttpClient({ url, auth })`),
  щоб токени передавалися автоматично; додайте `createAuthErrorMiddleware`
  для оновлення при отриманні 401.
- **Використовуйте реальний `expiresAt`** (через `context.token.expiresAt`
  із результату), щоб `autoRefresh` спрацьовував проактивно,
  а не за сценарієм «один невдалий запит на цикл».
- **`crossTabSync: { enabled: true }`**, якщо у вас немає
  конкретної причини відмовитися від цього.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookies та localStorage.** Оберіть одну
  транспортну модель; змішані підходи призводять до помилок під час оновлення чи очищення.
- **Спроби використати `AuthManager` / `setTokens`.** Їх не
  існує — натомість використовуйте `AuthenticationClient` + `setAuth` / `clearAuth`.

## Дивіться також {#see-also}

- [Автентифікація в netron-react](./react.md#authentication) — React-провайдер + захисники (guards)
- [Проміжне ПЗ (Middleware)](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Автентифікація в режимі cookies](../../auth/index.md) — модель cookies для закритої платформи
