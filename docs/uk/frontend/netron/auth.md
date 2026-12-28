---
sidebar_position: 7
id: "uk/frontend/netron/auth"
slug: "/uk/docs/frontend/netron/auth"
title: "Клієнт автентифікації"
description: "AuthenticationClient — зберігання токенів, автооновлення, синхронізація між вкладками, таймаут неактивності."
locale: "uk"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Клієнт автентифікації {#auth-client}

:::info
Щоб ознайомитися з моделлю авторизації всього фреймворку (рядки дозволів,
ABAC, міст RLS), почніть із розділу [Автентифікація та авторизація](../../auth/index.md).
Ця сторінка є довідником із **життєвого циклу токена** на стороні браузера.
:::

`AuthenticationClient` (із `@omnitron-dev/netron-browser`)
керує станом автентифікації на стороні браузера: де зберігається токен,
коли його оновлювати, як поширювати вхід/вихід між вкладками та
коли завершувати неактивну сесію за таймаутом.

Ви прикріплюєте його до транспортного клієнта (HTTP або WebSocket), щоб кожен
RPC-виклик передавав токен, а оновлення запускалося автоматично при
401. У React-застосунках його зазвичай обгортає [`AuthProvider`](./react.md#authentication) з netron-react — але клієнт
працює й автономно.

Перевірено відповідно до `packages/netron-browser/src/auth/`.

## Підключення {#wiring}

Передайте `AuthenticationClient` транспортному клієнту. Клієнт
додає токен до кожного запиту, а вбудоване проміжне ПЗ
`auth-error-handler` оновлює токен і повторює запит при 401:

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

> `AuthenticationClient` — це справжній клас; тут немає
> `AuthManager`, `setTokens` чи `clear()`. Використовуйте `setAuth()` /
> `clearAuth()` / `logout()` та `getToken()`.

## Параметри конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — усі поля необов'язкові:

| Параметр | За замовчуванням | Примітки |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Екземпляр `TokenStorage` (див. нижче). **Безпечний за замовчуванням** — пам'ять, а не localStorage. |
| `storageKey` | `'netron_auth_token'` | Для зручності: якщо `storage` не вказано, але задано `storageKey`, створюється `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Планувати оновлення до завершення терміну дії |
| `refreshThreshold` | `5 * 60_000` | Оновлювати за стільки мс до `expiresAt` |
| `autoAttach` | `true` | Додавати токен до вихідних запитів |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автовихід при простої |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронізувати вхід/вихід між вкладками |
| `transport` | — | Стратегія транспортування токена (Bearer / Cookie / Hybrid — див. нижче) |

## Бекенди сховища {#storage-backends}

`storage` приймає **екземпляр** `TokenStorage` (не рядок).
Із `@omnitron-dev/netron-browser` постачаються чотири реалізації:

| Клас | Зберігається після | Сценарій використання |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | нічого (очищується при перезавантаженні) | **За замовчуванням.** Найвищий рівень безпеки; користувач повторно автентифікується при перезавантаженні |
| `LocalTokenStorage(key?)` | закриття вкладки + перезавантаження | Тривалі сесії; більшість застосунків |
| `SessionTokenStorage(key?)` | закриття вкладки (окремо для кожної вкладки) | Режим «не запам'ятовувати мене» |
| `NoopTokenStorage` | — | Режим Cookie — браузер зберігає HttpOnly cookie, на стороні клієнта нічого не зберігається |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Інтерфейс `TokenStorage` складається з `getToken() / setToken() /
removeToken() / hasToken()`, а також загальних методів `getValue() / setValue()
/ removeValue()` (клієнт зберігає серіалізований контекст
поряд із токеном).

### Транспорти токенів (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Спосіб доставлення токена на сервер визначається змінним
`IClientTokenTransport` (T#176). Передайте один із них у параметр `transport`:

| Транспорт | Надсилає | Використання |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | заголовок `Authorization: Bearer <token>` (+ `?token=` у WS) | Модель bearer-токена за замовчуванням |
| `CookieClientTokenTransport` | нічого — встановлює `credentials: 'include'`, щоб браузер надсилав HttpOnly cookie | Автентифікація в режимі Cookie (у парі з `NoopTokenStorage`) |
| `HybridClientTokenTransport` | обидва — облікові дані cookie + заголовок bearer | Міграція / подвійний режим |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Формати токенів та результатів {#token--result-shapes}

Після автентифікації ви передаєте клієнту `AuthResult` (формат,
який повертає завдання автентифікації на вашому сервері):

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
`metadata.accessToken`, а токен оновлення з
`metadata.refreshToken` і використовує `context.token.expiresAt` для
проактивного оновлення. Для передачі лише самого токена (без повного результату) використовуйте
`setToken(token, context?)`; виклик `setToken` скидає будь-який попередній токен оновлення
та змінює `sessionId`, коли змінюється користувач або непрозорий токен.

## Процес автооновлення {#auto-refresh-flow}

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

Проактивне оновлення (`autoRefresh` + `refreshThreshold`) враховує розбіжність годинників
і повільні мережі; реактивне проміжне ПЗ `auth-error-handler`
перехоплює ситуації, коли оновлення знадобилося посеред виконання запиту.

### Дедуплікація одночасних запитів та ізоляція сесій {#concurrent-request-deduplication}

`refreshToken()` об'єднує одночасні виклики лише тоді, коли вони використовують **той самий
токен оновлення**. Якщо під час виконання оновлення відбувається вихід, заміна сесії (`setAuth` / `clearAuth`) або
зміна токена, `AuthenticationClient` перериває
застарілий `fetch` і завершує виклики старого оновлення з результатом
`{ success: false, error: 'Token refresh superseded' }`.

Кожен перехід сесії збільшує `auth.getSessionRevision()` (звичайні
оновлення для того самого користувача залишають ревізію незмінною). `HttpClient`, `WebSocketClient`
та `createAuthErrorMiddleware` фіксують `auth:revision` перед відправленням
запиту: якщо сесія змінюється до надсилання, виклик переривається з помилкою
`AbortError` (`'Session changed'`), а застаріла відповідь `401` від попередньої сесії
ніколи не очищує новішу сесію і не запускає в ній повторний запит.

### Відстеження змін області автентифікації (`watchAuthScope`) {#watching-auth-scope-changes}

Використовуйте `watchAuthScope(auth, onChange)` (експортується з
`@omnitron-dev/netron-browser`), щоб очищати стан застосунку або кешу, коли змінюється
фактична ідентичність чи область прав, не скидаючи їх під час звичайного
оновлення токена в межах тієї самої області:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` підписується на події `'authenticated'`, `'unauthenticated'` та
`'cross-tab-sync'`, порівнює `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` і консервативно спрацьовує для
непрозорих токенів (за відсутності `sessionId` або `userId`) чи непорожнього `context.metadata`.
`NetronReactClient` та `MultiBackendClient` підключають `watchAuthScope` автоматично.

## Синхронізація між вкладками {#cross-tab-sync}

З `crossTabSync: { enabled: true }` вхід і вихід в одній
вкладці поширюються на інші через подію сховища `storage` (клієнт
записує дані у `crossTabSync.syncKey`):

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
Синхронізація автентифікації між вкладками використовує події `storage`; окрема функція вибору лідера
для багато-вкладкового WebSocket із цим не пов'язана.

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
`onInactivity` (якщо задано), а потім `clearAuth()`. Підпишіться, щоб відреагувати
у вашому застосунку:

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

`AuthProvider` із netron-react обгортає життєвий цикл автентифікації та
надає `useAuth()`. Вхід виконується через обробник `onLogin` провайдера;
компоненти викликають `login` / `logout` (повний API провайдера див. у
[розділі про автентифікацію в netron-react](./react.md#authentication)):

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

### Захист маршрутів {#route-guards}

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

`<AuthGuard>` рендерить дочірні елементи, якщо користувач автентифікований, інакше — свій
`fallback` (а також може робити `redirectTo`); `<GuestGuard>` працює навпаки.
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

`hasRole(role)` перевіряє `roles` контексту; `hasAnyRole(roles)`
/ `hasAllRoles(roles)` призначені для перевірки масивів ролей.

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

Двоетапний процес дозволяє не показувати поле для введення коду 2FA у формі пароля,
поки в ньому не виникне потреба. (У React краще використовувати `useAuth().login(values)` —
він запускає `onLogin` провайдера і викликає `setAuth` за вас.)

## Процес входу з WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Для клієнта не має значення джерело — `setAuth` зберігає
результат однаково незалежно від методу.

## Програмний доступ до токена (для досвідчених) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Корисно для прямих викликів `fetch` поза RPC-клієнтом (завантаження
файлів, сторонні SDK) — просто об'єднайте `getAuthHeaders()` із вашим
запитом.

## Власне налаштування оновлення {#custom-refresh}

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

- **Сховище за замовчуванням — пам'ять** — безпечно за замовчуванням. Переходьте на
  `LocalTokenStorage` лише тоді, коли вам потрібне збереження між
  перезавантаженнями, і враховуйте, що токени в localStorage доступні
  будь-якому скрипту на цьому origin (XSS = компрометація токена).
- **HttpOnly cookies** захищені від XSS, але потребують захисту від
  CSRF — використовуйте `CookieClientTokenTransport` + `NoopTokenStorage`
  та проміжне ПЗ `csrf` (`createCsrfMiddleware`). Оберіть одну
  модель і дотримуйтеся її.
- **Не логуйте токени.** Навіть на рівні `debug`.
- **Таймаут неактивності** важливий для спільних / публічних комп'ютерів —
  за замовчуванням 30 хв; для адміністративних інтерфейсів робіть його коротким.
- **Хуки ротації токенів** (`auth.on('token-refreshed', …)`) дозволяють
  відображати ротацію сесій на панелі безпеки.

## Найкращі практики {#best-practices}

- **Один `AuthenticationClient` на весь застосунок**, підключений до початку
  будь-яких RPC-викликів.
- **Прикріплюйте його до транспорту** (`new HttpClient({ url, auth })`),
  щоб токени передавалися автоматично; додайте `createAuthErrorMiddleware`
  для оновлення при 401.
- **Використовуйте реальне значення `expiresAt`** (через поле результату
  `context.token.expiresAt`), щоб `autoRefresh` спрацьовував проактивно,
  а не через один невдалий запит на цикл.
- **`crossTabSync: { enabled: true }`** — залишайте увімкненим, якщо у вас немає
  конкретної причини вимкнути його.

## Антипатерни {#anti-patterns}

- **Зберігання токенів одночасно в cookies і в localStorage.** Оберіть одну
  модель транспорту; змішані підходи призводять до помилок оновлення та очищення.
- **Спроби використати `AuthManager` / `setTokens`.** Їх не
  існує — є `AuthenticationClient` і `setAuth` / `clearAuth`.

## Див. також {#see-also}

- [Автентифікація в netron-react](./react.md#authentication) — провайдер і захисники для React
- [Проміжне ПЗ](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Автентифікація в режимі Cookie](../../auth/index.md) — модель cookie для закритої платформи
