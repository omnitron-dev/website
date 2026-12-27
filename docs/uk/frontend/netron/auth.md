---
sidebar_position: 7
id: "uk/frontend/netron/auth"
slug: "/uk/docs/frontend/netron/auth"
title: "Клієнт автентифікації"
description: "AuthenticationClient — зберігання токенів, автооновлення, синхронізація між вкладками, таймаут неактивності."
locale: "uk"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Клієнт автентифікації {#auth-client}

:::info
Для ознайомлення із загальнофреймворковою моделлю авторизації (рядки дозволів,
ABAC, міст RLS) почніть із розділу [Автентифікація та авторизація](../../auth/index.md).
Ця сторінка є довідником із **життєвого циклу токенів** на боці браузера.
:::

`AuthenticationClient` (з `@omnitron-dev/netron-browser`)
відповідає за стан автентифікації на боці браузера: де зберігається токен,
коли його оновлювати, як поширювати вхід/вихід між вкладками та
коли завершувати неактивну сесію за таймаутом.

Ви підключаєте його до транспортного клієнта (HTTP або WebSocket), щоб кожен
RPC-виклик передавав токен, а оновлення запускалося автоматично у відповідь на
401. У React-застосунках він зазвичай обгорнутий компонентом
[`AuthProvider`](./react.md#authentication) з netron-react — проте клієнт
працює й автономно.

Перевірено за `packages/netron-browser/src/auth/`.

## Підключення {#wiring}

Передайте `AuthenticationClient` транспортному клієнту. Клієнт
додає токен до кожного запиту, а вбудоване проміжне ПЗ
`auth-error-handler` оновлює токен і повторює запит у разі 401:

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

> `AuthenticationClient` — це реальний клас: немає ні
> `AuthManager`, ні `setTokens`, ні `clear()`. Використовуйте `setAuth()` /
> `clearAuth()` / `logout()` і `getToken()`.

## Параметри конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — усі поля необов'язкові:

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Екземпляр `TokenStorage` (див. нижче). **Безпечно за замовчуванням** — пам'ять, а не localStorage. |
| `storageKey` | `'netron_auth_token'` | Для зручності: якщо `storage` не передано, але задано `storageKey`, створюється `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Запланувати оновлення до завершення терміну дії |
| `refreshThreshold` | `5 * 60_000` | Оновлювати за стільки мс до `expiresAt` |
| `autoAttach` | `true` | Додавати токен до вихідних запитів |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автоматичний вихід у разі бездіяльності |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронізація входу/виходу між вкладками |
| `transport` | — | Стратегія транспорту токена (Bearer / Cookie / Hybrid — див. нижче) |

## Сховища токенів {#storage-backends}

`storage` приймає **екземпляр** `TokenStorage` (а не рядок).
У `@omnitron-dev/netron-browser` постачаються чотири реалізації:

| Клас | Переживає | Сценарій використання |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | нічого (перезавантаження очищує) | **За замовчуванням.** Найвищий рівень безпеки; користувач проходить повторну автентифікацію після перезавантаження |
| `LocalTokenStorage(key?)` | закриття вкладки + перезавантаження | Довготривалі сесії; більшість застосунків |
| `SessionTokenStorage(key?)` | закриття вкладки (окремо для вкладки) | Режим «Не запам'ятовувати мене» |
| `NoopTokenStorage` | — | Режим cookie — браузер зберігає HttpOnly cookie, на боці клієнта нічого не зберігається |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Інтерфейс `TokenStorage` містить методи `getToken() / setToken() /
removeToken() / hasToken()`, а також узагальнені `getValue() / setValue()
/ removeValue()` (клієнт зберігає серіалізований контекст
поруч із токеном).

### Транспорти токенів (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Спосіб доставлення токена на сервер визначається змінним
`IClientTokenTransport` (T#176). Передайте один із них як `transport`:

| Транспорт | Надсилає | Використання |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | заголовок `Authorization: Bearer <token>` (+ `?token=` у WS) | Модель bearer-токена за замовчуванням |
| `CookieClientTokenTransport` | нічого — встановлює `credentials: 'include'`, щоб браузер надсилав HttpOnly cookie | Автентифікація в режимі cookie (у парі з `NoopTokenStorage`) |
| `HybridClientTokenTransport` | обидва варіанти — облікові дані cookie + заголовок bearer | Міграція / подвійний режим |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Формати токенів і результатів {#token--result-shapes}

Після автентифікації ви передаєте клієнту об'єкт `AuthResult` (структуру,
яку повертає завдання автентифікації вашого сервера):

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

`setAuth(result)` зчитує токен доступу з
`metadata.accessToken` і токен оновлення з
`metadata.refreshToken`, а також використовує `context.token.expiresAt` для
проактивного оновлення. Для передачі самого лише токена (без повного результату) використовуйте
`setToken(token, context?)`.

## Потік автооновлення {#auto-refresh-flow}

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
обробляє ситуацію, коли термін дії сплив посеред запиту.

### Дедуплікація одночасних запитів {#concurrent-request-deduplication}

`refreshToken()` об'єднує одночасні виклики через єдиний спільний
`refreshPromise` — кілька запитів, що одночасно отримали 401,
використовують один виклик оновлення замість окремих звернень до ендпоїнта.

## Синхронізація між вкладками {#cross-tab-sync}

За увімкненого `crossTabSync: { enabled: true }` вхід / вихід в одній
вкладці поширюється на інші через подію `storage` (клієнт
записує дані до `crossTabSync.syncKey`):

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
виконання.) Синхронізація автентифікації між вкладками використовує події `storage`; окрема
функція вибору лідера WebSocket між вкладками із цим не пов'язана.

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
`onInactivity` (якщо передано), а потім `clearAuth()`. Підпишіться, щоб
реагувати у вашому застосунку:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Підписки на події {#event-subscriptions}

Підписуйтеся за допомогою `on(event, handler)` / відписуйтеся через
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

`AuthProvider` із netron-react обгортає життєвий цикл автентифікації та
надає `useAuth()`. Вхід виконується через обробник `onLogin`
провайдера; компоненти викликають `login` / `logout` (див.
[розділ автентифікації netron-react](./react.md#authentication), щоб переглянути
повний API провайдера):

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

`useAuth()` повертає `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Захисники маршрутів {#route-guards}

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

`<AuthGuard>` відображає дочірні елементи після автентифікації, інакше — свій
`fallback` (і може виконувати `redirectTo`); `<GuestGuard>` працює навпаки.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` обмежують доступ
на основі RBAC.

### Контент з обмеженням за ролями {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` перевіряє `roles` у контексті; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` охоплюють випадки з масивами.

## Потік входу з 2FA {#sign-in-flow-with-2fa}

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

Двоетапний потік дозволяє не показувати поле 2FA у формі пароля,
доки воно не знадобиться. (У React варто надавати перевагу `useAuth().login(values)` —
він запускає `onLogin` провайдера та самостійно викликає `setAuth`.)

## Потік входу через WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Клієнту байдуже до джерела — `setAuth` зберігає
результат однаково незалежно від методу.

## Програмний доступ до токена (додатково) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Корисно для прямих викликів `fetch` поза межами RPC-клієнта (завантаження
файлів, сторонні SDK) — додайте `getAuthHeaders()` до вашого
запиту.

## Налаштування запиту оновлення {#custom-refresh}

`refreshConfig` формує запит на оновлення — використовуйте `buildBody` /
`headers` / `method`, якщо оновлення не є звичайним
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

## Міркування щодо безпеки {#security-considerations}

- **Сховище за замовчуванням — пам'ять** — безпека за замовчуванням. Вмикайте
  `LocalTokenStorage` лише тоді, коли потрібне збереження між
  перезавантаженнями, і враховуйте, що токени в localStorage доступні
  будь-якому скрипту на цьому origin (XSS = компрометація токена).
- **HttpOnly cookies** захищені від XSS, але потребують захисту від
  CSRF — використовуйте `CookieClientTokenTransport` + `NoopTokenStorage`
  та проміжне ПЗ `csrf` (`createCsrfMiddleware`). Оберіть одну
  модель і дотримуйтеся її.
- **Не логуйте токени.** Навіть на рівні `debug`.
- **Таймаут неактивності** важливий для спільних / публічних комп'ютерів —
  за замовчуванням 30 хв; для адміністративних інтерфейсів робіть його коротшим.
- **Хуки ротації токенів** (`auth.on('token-refreshed', …)`) дають змогу
  відображати ротацію сесій на панелі безпеки.

## Найкращі практики {#best-practices}

- **Один `AuthenticationClient` на застосунок**, підключений до виконання будь-яких
  RPC-викликів.
- **Прив'яжіть його до транспорту** (`new HttpClient({ url, auth })`),
  щоб токени передавалися автоматично; додайте `createAuthErrorMiddleware`
  для оновлення у разі 401.
- **Використовуйте реальний `expiresAt`** (через поле результату
  `context.token.expiresAt`), щоб `autoRefresh` спрацьовував проактивно,
  а не через один невдалий запит у кожному циклі.
- **`crossTabSync: { enabled: true }`**, якщо немає
  конкретної причини вимикати цю функцію.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookies і в localStorage.** Оберіть одну
  модель транспорту; змішані підходи призводять до помилок оновлення й очищення.
- **Звернення до `AuthManager` / `setTokens`.** Їх не
  існує — натомість використовуйте `AuthenticationClient` + `setAuth` / `clearAuth`.

## Див. також {#see-also}

- [Автентифікація netron-react](./react.md#authentication) — провайдер і захисники для React
- [Проміжне ПЗ](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Автентифікація в режимі cookie](../../auth/index.md) — модель cookie закритої платформи
