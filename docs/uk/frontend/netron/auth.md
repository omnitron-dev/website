---
sidebar_position: 7
id: "uk/frontend/netron/auth"
slug: "/uk/docs/frontend/netron/auth"
title: "Клієнт автентифікації"
description: "AuthenticationClient — зберігання токенів, автоматичне оновлення, синхронізація між вкладками, тайм-аут неактивності."
locale: "uk"
canonicalId: "frontend/netron/auth"
canonicalSha256: "ac2e09d3fc88d51f"
---

# Клієнт автентифікації {#auth-client}

:::info
Щоб ознайомитися з моделлю авторизації на рівні всього фреймворку (рядки дозволів,
ABAC, міст RLS), почніть із розділу [Автентифікація та авторизація](../../auth/index.md).
Ця сторінка є довідником щодо **життєвого циклу токена** на стороні браузера.
:::

`AuthenticationClient` (з `@omnitron-dev/netron-browser`)
керує станом автентифікації на стороні браузера: де зберігається токен,
коли його оновлювати, як поширювати вхід/вихід між вкладками та
коли завершувати неактивну сесію за тайм-аутом.

Ви підключаєте його до транспортного клієнта (HTTP або WebSocket), щоб кожен
RPC-виклик передавав токен, а оновлення запускалося автоматично в разі
отримання 401. У застосунках React він зазвичай обгорнутий компонентом
[`AuthProvider`](./react.md#authentication) із netron-react — але клієнт
працює і самостійно.

Перевірено за `packages/netron-browser/src/auth/`.

## Підключення {#wiring}

Передайте `AuthenticationClient` транспортному клієнту. Клієнт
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

> `AuthenticationClient` — це реальний клас: тут немає
> `AuthManager`, немає `setTokens` і немає `clear()`. Використовуйте `setAuth()` /
> `clearAuth()` / `logout()` та `getToken()`.

## Параметри конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — усі поля необов'язкові:

| Параметр | За замовчуванням | Примітки |
| -------- | ---------------- | -------- |
| `storage` | `new MemoryTokenStorage()` | Екземпляр `TokenStorage` (див. нижче). **Безпечно за замовчуванням** — пам'ять, а не localStorage. |
| `storageKey` | `'netron_auth_token'` | Для зручності: якщо `storage` не вказано, але задано `storageKey`, створюється `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Планувати оновлення до завершення терміну дії |
| `refreshThreshold` | `5 * 60_000` | Оновлювати за вказану кількість мс до `expiresAt` |
| `autoAttach` | `true` | Додавати токен до вихідних запитів |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автоматичний вихід через неактивність |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронізація входу/виходу між вкладками |
| `transport` | — | Стратегія транспортування токена (Bearer / Cookie / Hybrid — див. нижче) |

## Бекенди зберігання {#storage-backends}

`storage` приймає **екземпляр** `TokenStorage` (не рядок).
У `@omnitron-dev/netron-browser` постачаються чотири реалізації:

| Клас | Переживає | Сценарій використання |
| ---- | --------- | --------------------- |
| `MemoryTokenStorage` | нічого (очищується при перезавантаженні) | **За замовчуванням.** Найвища безпека; користувач проходить повторну автентифікацію після перезавантаження |
| `LocalTokenStorage(key?)` | закриття вкладки + перезавантаження | Довготривалі сесії; більшість застосунків |
| `SessionTokenStorage(key?)` | закриття вкладки (на рівні вкладки) | Режим «Не запам'ятовувати мене» |
| `NoopTokenStorage` | — | Режим cookie — браузер зберігає HttpOnly-cookie, на стороні клієнта нічого не зберігається |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Інтерфейс `TokenStorage` включає `getToken() / setToken() /
removeToken() / hasToken()`, а також узагальнені `getValue() / setValue()
/ removeValue()` (клієнт зберігає серіалізований контекст
поруч із токеном). `LocalTokenStorage` і `SessionTokenStorage` працюють за
принципом best-effort: помилки запису до сховища (наприклад, обмеження приватного
режиму перегляду або перевищення квоти) тихо ігноруються замість викидання винятку.

### Транспорти токенів (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Спосіб доставлення токена на сервер визначається змінним
`IClientTokenTransport` (T#176). Передайте один із них у `transport`:

| Транспорт | Надсилає | Параметри / Використання |
| --------- | -------- | ------------------------ |
| `BearerClientTokenTransport` | Заголовок `Authorization: Bearer <token>` (+ `?token=` для WS) | Стандартна модель із bearer-токеном; приймає `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | нічого — встановлює `credentials: 'include'`, щоб браузер надсилав HttpOnly-cookie | Автентифікація в режимі cookie (використовуйте з `NoopTokenStorage`); приймає `{ credentials? }` |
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
У версії `v0.4.51` вбудовані виклики `fetch()` для `refreshConfig` і `logoutConfig`
у `AuthenticationClient` **не** передають `credentials: 'include'` з `transport`, а
`refreshToken()` одразу повертає `{ success: false, error: 'No refresh token available' }`,
коли на клієнті немає `refreshToken` (що завжди так при використанні
`NoopTokenStorage`). У режимі HttpOnly-cookie виконуйте оновлення та вихід через
явний виклик `fetch(..., { credentials: 'include' })` або RPC-виклик, а потім викликайте
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Формати токенів і результатів {#token--result-shapes}

Після автентифікації ви передаєте клієнту `AuthResult` (формат,
який повертає завдання автентифікації вашого сервера):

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
інакше він отримує токен доступу з `metadata.accessToken`, за його відсутності —
з `metadata.token` і `context.metadata.token`, зчитує `metadata.refreshToken`
і використовує `context.token.expiresAt` для проактивного оновлення. Для передачі самого токена (без
повного результату) використовуйте `setToken(token, context?)`: передача порожнього рядка викликає
`clearAuth()`, оновлення для того самого користувача зберігають наявні `refreshToken` і
`sessionId`, а зміна користувача або непрозорого токена скидає попередній
`refreshToken` і оновлює `sessionId`.

## Процес автоматичного оновлення {#auto-refresh-flow}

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
обробляє ситуацію, коли оновлення спрацювало посеред запиту.

### Дедуплікація одночасних запитів та ізоляція сесій {#concurrent-request-deduplication}

`refreshToken()` об'єднує одночасні виклики лише тоді, коли вони використовують **однаковий
refresh-токен**. Якщо під час виконання оновлення відбувається вихід, заміна сесії (`setAuth` / `clearAuth`) або
зміна токена, `AuthenticationClient` перериває застарілий `fetch` і завершує виклики попереднього оновлення з результатом
`{ success: false, error: 'Token refresh superseded' }`.

Кожен перехід сесії збільшує `auth.getSessionRevision()` (звичайні
оновлення для того самого користувача залишають ревізію незмінною). `HttpClient`, `WebSocketClient`
та `createAuthErrorMiddleware` фіксують `auth:revision` перед відправленням
запиту: якщо сесія змінюється до відправлення, виклик переривається з
`AbortError` (`'Session changed'`), а застаріла відповідь `401` від попередньої сесії
ніколи не очищує новішу сесію і не повторює запит у ній.

### Відстеження змін області автентифікації (`watchAuthScope`) {#watching-auth-scope-changes}

Використовуйте `watchAuthScope(auth, onChange)` (експортується з
`@omnitron-dev/netron-browser`), щоб очищувати стан застосунку або кешу, коли
змінюється фактична ідентичність чи область дозволів, без скидання під час звичайних
оновлень токена в межах тієї самої області:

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

Коли задано `crossTabSync: { enabled: true }`, вхід / вихід в одній
вкладці поширюється на інші через подію сховища `storage` (клієнт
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
виконання.) Отримавши подію синхронізації між вкладками, вкладка-отримувач скидає свій локальний стан до
неавтентифікованого перед відновленням зі сховища та скидає таймер неактивності.
Міжвкладкова синхронізація автентифікації використовує події `storage`; окрема функція
вибору лідера WebSocket між вкладками з цим не пов'язана.

## Тайм-аут неактивності {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

Коли час очікування спливає, клієнт генерує подію `'inactivity'`, викликає
`onInactivity` (якщо задано), а потім `clearAuth()`. Підпишіться, щоб реагувати
у своєму застосунку:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Підписки на події {#event-subscriptions}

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

Компонент `AuthProvider` із netron-react обгортає життєвий цикл автентифікації та
надає `useAuth()`. Вхід виконується через обробник `onLogin` провайдера;
компоненти викликають `login` / `logout` (повний API провайдера див. у
[розділі автентифікації netron-react](./react.md#authentication)):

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

`useAuth()` повертає `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Передайте наявний `AuthenticationClient` через проп `client` компонента `AuthProvider`, якщо
автентифікація спільна з `NetronReactClient` або якщо ви налаштовуєте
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

`<AuthGuard>` відображає дочірні елементи, якщо користувач автентифікований, інакше — свій стан `fallback` або
`loading`, а також приймає вбудовані пропи RBAC/користувацької перевірки (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` працює
навпаки. `<RoleGuard role="…">` та `<PermissionGuard permission="…">`
надають спеціалізовані RBAC-обмеження. Зверніть увагу, що `redirectTo` в `AuthGuard` і
`GuestGuard` виконує перехід через `window.location.href = redirectTo` (повне перезавантаження
сторінки, а не навігацію SPA-маршрутизатора).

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
/ `hasAllRoles(roles)` покривають випадки з масивами ролей.

## Процес входу з 2FA {#sign-in-flow-with-2fa}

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

Двоетапний процес дозволяє не показувати поле 2FA у формі пароля,
доки воно не знадобиться. (У React віддавайте перевагу `useAuth().login(values)` —
він запускає `onLogin` провайдера та викликає `setAuth` за вас.)

## Процес входу з WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Клієнту байдуже, звідки прийшли дані — `setAuth` зберігає
результат однаково, незалежно від способу.

## Програмний доступ до токена (додатково) {#programmatic-token-access-advanced}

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

Використовуйте `auth.setRefreshToken(token, expiresAt?)`, щоб оновити refresh-токен
безпосередньо, і викликайте `auth.destroy()` під час утилізації екземпляра клієнта, щоб від'єднати
його слухачі подій `storage`/активності на `window` і таймери. Це корисно для прямих викликів `fetch`
поза RPC-клієнтом (завантаження файлів, сторонні SDK) — додайте
`getAuthHeaders()` і `getRequestCredentials()` до вашого запиту.

## Користувацьке оновлення {#custom-refresh}

`refreshConfig` формує запит на оновлення — використовуйте `buildBody` /
`headers` / `method`, якщо оновлення не є звичайним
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

- **Сховище за замовчуванням — пам'ять** — безпечно за замовчуванням. Переходьте на
  `LocalTokenStorage` лише тоді, коли потрібне збереження між
  перезавантаженнями, і враховуйте, що токени в localStorage доступні
  будь-якому скрипту на цьому ж origin (XSS = компрометація токена).
- **HttpOnly-cookie** захищені від XSS, але потребують захисту від
  CSRF — використовуйте `CookieClientTokenTransport` + `NoopTokenStorage`
  і проміжне ПЗ `csrf` (`createCsrfMiddleware`). Оберіть одну
  модель і дотримуйтеся її.
- **Не логуйте токени.** Навіть на рівні `debug`.
- **Тайм-аут неактивності** важливий для спільних / публічних комп'ютерів —
  за замовчуванням 30 хв; для адміністративних інтерфейсів робіть його коротким.
- **Хуки ротації токенів** (`auth.on('token-refreshed', …)`) дають змогу
  відображати ротацію сесій на панелі безпеки.

## Найкращі практики {#best-practices}

- **Один екземпляр `AuthenticationClient` на застосунок**, підключений до того, як надійде будь-який RPC-виклик.
- **Прив'яжіть його до транспорту** (`new HttpClient({ url, auth })`), щоб токени передавалися автоматично; додайте `createAuthErrorMiddleware` для оновлення при відповіді 401.
- **Використовуйте реальне значення `expiresAt`** (через `context.token.expiresAt` із результату), щоб `autoRefresh` спрацьовував завчасно, а не після одного невдалого запиту на цикл.
- **`crossTabSync: { enabled: true }`**, якщо у вас немає конкретної причини вимикати цю опцію.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookies і в localStorage.** Оберіть одну транспортну модель; змішані підходи призводять до помилок під час оновлення або очищення.
- **Спроби використати `AuthManager` / `setTokens`.** Таких API не існує — потрібно використовувати `AuthenticationClient` + `setAuth` / `clearAuth`.

## Дивіться також {#see-also}

- [Автентифікація в netron-react](./react.md#authentication) — React-провайдер і гарди
- [Проміжні обробники (Middleware)](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Автентифікація в режимі cookie](../../auth/index.md) — модель на основі cookie для закритої платформи
