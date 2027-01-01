---
sidebar_position: 7
id: "ru/frontend/netron/auth"
slug: "/ru/docs/frontend/netron/auth"
title: "Клиент аутентификации"
description: "AuthenticationClient — хранение токенов, автообновление, синхронизация между вкладками и тайм-аут неактивности."
locale: "ru"
canonicalId: "frontend/netron/auth"
canonicalSha256: "39df1be61120f185"
---

# Клиент аутентификации {#auth-client}

:::info
Чтобы ознакомиться с общефреймворковой моделью авторизации (строки прав доступа,
ABAC, мост RLS), начните с раздела [Аутентификация и авторизация](../../auth/index.md).
Эта страница представляет собой справочник по **жизненному циклу токена** на стороне браузера.
:::

`AuthenticationClient` (из `@omnitron-dev/netron-browser`)
отвечает за состояние аутентификации на стороне браузера: где хранится токен,
когда его нужно обновлять, как распространять вход и выход между вкладками и
когда завершать неактивную сессию по тайм-ауту.

Вы подключаете его к транспортному клиенту (HTTP или WebSocket), чтобы каждый
RPC-вызов передавал токен, а при ответе 401 автоматически запускалось обновление.
В React-приложениях он обычно оборачивается в
[`AuthProvider`](./react.md#authentication) из `netron-react`, однако клиент
работает и автономно.

Проверено по `packages/netron-browser/src/auth/`.

## Подключение {#wiring}

Передайте `AuthenticationClient` в транспортный клиент. Клиент
прикрепляет токен к каждому запросу, а встроенный middleware
`auth-error-handler` выполняет обновление и повторный запрос при ошибке 401:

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

> `AuthenticationClient` — это реальный класс; классов или методов
> `AuthManager`, `setTokens` и `clear()` не существует. Используйте `setAuth()` /
> `clearAuth()` / `logout()` и `getToken()`.

## Параметры конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — все поля необязательны:

| Параметр | По умолчанию | Примечания |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | Экземпляр `TokenStorage` (см. ниже). **Безопасность по умолчанию** — память, а не `localStorage`. |
| `storageKey` | `'netron_auth_token'` | Для удобства: если `storage` не указан, но задан `storageKey`, создаётся `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Планировать обновление до истечения срока действия |
| `refreshThreshold` | `5 * 60_000` | Обновлять за указанное число миллисекунд до `expiresAt` |
| `autoAttach` | `true` | Прикреплять токен к исходящим запросам |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автоматический выход при бездействии |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронизировать вход и выход между вкладками |
| `transport` | — | Стратегия транспорта токена (`Bearer` / `Cookie` / `Hybrid` — см. ниже) |

## Бэкенды хранилища {#storage-backends}

`storage` принимает **экземпляр** `TokenStorage` (не строку).
Пакет `@omnitron-dev/netron-browser` поставляет четыре реализации:

| Класс | Переживает | Сценарий использования |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | ничего (очищается при перезагрузке) | **По умолчанию.** Максимальная безопасность; пользователь заново проходит аутентификацию при перезагрузке |
| `LocalTokenStorage(key?)` | закрытие вкладки и перезагрузку | Долгоживущие сессии; большинство приложений |
| `SessionTokenStorage(key?)` | перезагрузку в пределах вкладки (per-tab) | Режим «Не запоминать меня» |
| `NoopTokenStorage` | — | Режим cookie — браузер хранит HttpOnly-cookie, на стороне клиента ничего не сохраняется |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Интерфейс `TokenStorage` включает методы `getToken() / setToken() /
removeToken() / hasToken()`, а также универсальные методы `getValue() / setValue()
/ removeValue()` (клиент сохраняет сериализованный контекст рядом с токеном).
`LocalTokenStorage` и `SessionTokenStorage` работают по принципу best-effort: ошибки записи
в хранилище (например, ограничения режима инкогнито или превышение квоты)
тихо игнорируются вместо выбрасывания исключения.

### Транспорты токенов (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Способ передачи токена на сервер задаётся подключаемым интерфейсом
`IClientTokenTransport` (T#176). Передайте нужную реализацию в параметре `transport`:

| Транспорт | Передаёт | Параметры / применение |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | Заголовок `Authorization: Bearer <token>` (+ `?token=` в WS) | Модель bearer-токенов по умолчанию; принимает `{ headerName?, tokenPrefix?, wsQueryParam? }` |
| `CookieClientTokenTransport` | ничего — устанавливает `credentials: 'include'`, чтобы браузер отправлял HttpOnly-cookie | Аутентификация на основе cookie (используйте в паре с `NoopTokenStorage`); принимает `{ credentials? }` |
| `HybridClientTokenTransport` | оба варианта — учётные данные cookie и заголовок bearer | Миграция / двойной режим; принимает `{ bearer?, cookie? }` |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Ограничение обновления и выхода в режиме cookie"}
В версии `v0.4.46` встроенные вызовы `fetch()` в `refreshConfig` и `logoutConfig`
у `AuthenticationClient` **не** пробрасывают параметр `credentials: 'include'` из `transport`,
а `refreshToken()` немедленно возвращает `{ success: false, error: 'No refresh token available' }`,
если у клиента отсутствует локальный `refreshToken` (что всегда происходит при использовании
`NoopTokenStorage`). В режиме HttpOnly-cookie выполняйте обновление и выход через
явный вызов `fetch(..., { credentials: 'include' })` или RPC-вызов, после чего вызывайте
`auth.setAuth(result)` / `auth.clearAuth()`.
:::

## Структура токенов и результата аутентификации {#token--result-shapes}

После аутентификации вы передаёте клиенту объект `AuthResult` (структуру,
которую возвращает задача аутентификации на вашем сервере):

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

`setAuth(result)` ничего не делает, если `!result.success || !result.context`;
в противном случае он извлекает токен доступа из `metadata.accessToken` с резервным
переходом к `metadata.token` и `context.metadata.token`, считывает `metadata.refreshToken`
и использует `context.token.expiresAt` для проактивного обновления. Для передачи только токена
(без полного результата) используйте `setToken(token, context?)`: передача пустой строки вызывает
`clearAuth()`, обновления для того же пользователя сохраняют существующие `refreshToken` и
`sessionId`, а смена пользователя или непрозрачного (opaque) токена сбрасывает прежний
`refreshToken` и ротирует `sessionId`.

## Процесс автоматического обновления {#auto-refresh-flow}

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

Проактивное обновление (`autoRefresh` + `refreshThreshold`) компенсирует расхождение часов
и медленные сети, а реактивный middleware `auth-error-handler` обрабатывает ситуации,
когда обновление потребовалось прямо во время выполнения запроса.

### Дедупликация параллельных запросов и изоляция сессий {#concurrent-request-deduplication}

`refreshToken()` объединяет параллельные вызовы только в том случае, если они используют **один и тот же
refresh-токен**. Если во время выполнения обновления происходит выход, замена сессии (`setAuth` / `clearAuth`)
или смена токена, `AuthenticationClient` прерывает устаревший `fetch`
и завершает вызовы прежнего обновления с результатом
`{ success: false, error: 'Token refresh superseded' }`.

Каждый переход сессии увеличивает `auth.getSessionRevision()` (обычные
обновления токена для того же пользователя сохраняют номер ревизии неизменным). `HttpClient`, `WebSocketClient`
и `createAuthErrorMiddleware` фиксируют `auth:revision` перед отправкой
запроса: если сессия изменяется до отправки, вызов прерывается с ошибкой
`AbortError` (`'Session changed'`), а запоздавший ответ `401` от предыдущей сессии
никогда не очищает новую сессию и не вызывает повторный запрос в ней.

### Отслеживание изменений области аутентификации (`watchAuthScope`) {#watching-auth-scope-changes}

Используйте `watchAuthScope(auth, onChange)` (экспортируется из
`@omnitron-dev/netron-browser`), чтобы очищать состояние приложения или кеша при изменении
действующей учётной записи или области полномочий без сброса при обычных обновлениях токена
в той же области:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` подписывается на `'authenticated'`, `'unauthenticated'` и
`'cross-tab-sync'`, сравнивает `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` и консервативно срабатывает на
непрозрачных токенах (при отсутствии `sessionId` или `userId`) либо при непустом `context.metadata`.
`NetronReactClient` и `MultiBackendClient` подключают `watchAuthScope` автоматически.

## Синхронизация между вкладками {#cross-tab-sync}

При `crossTabSync: { enabled: true }` вход и выход в одной
вкладке передаются в остальные через событие хранилища `storage` (клиент
записывает данные по ключу `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` переключают этот режим во время
выполнения.) При получении события синхронизации между вкладками принимающая вкладка сбрасывает
своё локальное состояние в неаутентифицированное перед восстановлением из хранилища и сбрасывает
таймер неактивности. Межвкладочная синхронизация аутентификации использует события `storage`;
отдельный механизм выбора лидера WebSocket между вкладками с ней не связан.

## Тайм-аут неактивности {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

По истечении тайм-аута клиент генерирует событие `'inactivity'`, вызывает
`onInactivity` (если передан), а затем `clearAuth()`. Подпишитесь на событие, чтобы
реагировать в своём приложении:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Подписки на события {#event-subscriptions}

Подписывайтесь с помощью `on(event, handler)` и отписывайтесь с помощью
`off(event, handler)`. Шесть типов событий:

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## Интеграция с React {#react-integration}

`AuthProvider` из `netron-react` оборачивает жизненный цикл аутентификации и
предоставляет хук `useAuth()`. Вход выполняется через обработчик провайдера
`onLogin`; компоненты вызывают `login` / `logout` (полное API провайдера см. в
[разделе об аутентификации в netron-react](./react.md#authentication)):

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

`useAuth()` возвращает `{ isAuthenticated, isLoading, user, token, error, login,
logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

Передайте существующий `AuthenticationClient` через проп `client` компонента `AuthProvider`,
если вы делите аутентификацию с `NetronReactClient` или настраиваете
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `inactivityConfig`
или `crossTabSync` (`AuthConfig` пробрасывает только `storage: 'local' | 'session' | 'memory'`,
`autoRefresh`, `refreshThreshold`, `refreshEndpoint` и `logoutEndpoint`).
`AuthProvider` также принимает колбэки `onAuthenticated`, `onLogout` и `onError`.
Сопутствующие экспорты из `@omnitron-dev/netron-react/auth` включают
`useAuthRequired`, `useUser`, `useIsAuthenticated`, `<Show>` и `<Hide>`.

### Защита маршрутов {#route-guards}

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

`<AuthGuard>` рендерит дочерние элементы при наличии аутентификации, а иначе — состояние
`fallback` или `loading`, а также поддерживает встроенные RBAC- и пользовательские пропы (`roles`,
`allRoles`, `permissions`, `allPermissions`, `authorize`); `<GuestGuard>` работает
обратным образом. `<RoleGuard role="…">` и `<PermissionGuard permission="…">`
предоставляют специализированные проверки RBAC. Обратите внимание, что `redirectTo` в `AuthGuard` и
`GuestGuard` выполняет переход через `window.location.href = redirectTo` (полная перезагрузка
страницы вместо навигации маршрутизатора SPA).

### Контент с ограничением по ролям {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` проверяет поле `roles` в контексте; `hasAnyRole(roles)`
и `hasAllRoles(roles)` предназначены для проверки массивов ролей.

## Процесс входа с 2FA {#sign-in-flow-with-2fa}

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

Двухэтапный процесс позволяет не показывать поле ввода 2FA в форме пароля,
пока оно не потребуется. (При использовании React предпочтительнее вызывать `useAuth().login(values)` —
этот метод запускает `onLogin` провайдера и сам вызывает `setAuth`.)

## Процесс входа с WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Клиенту неважен способ входа — `setAuth` сохраняет
результат одинаковым образом независимо от выбранного метода.

## Программный доступ к токену (расширенный сценарий) {#programmatic-token-access-advanced}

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

Используйте `auth.setRefreshToken(token, expiresAt?)` для прямого обновления
refresh-токена и вызывайте `auth.destroy()` при освобождении экземпляра клиента, чтобы
снять его обработчики событий `storage`/активности на `window` и таймеры. Это полезно для прямых
вызовов `fetch` вне RPC-клиента (загрузка файлов, сторонние SDK) — просто объедините
`getAuthHeaders()` и `getRequestCredentials()` с параметрами вашего запроса.

## Пользовательское обновление токена {#custom-refresh}

`refreshConfig` определяет формат запроса на обновление — используйте `buildBody` /
`headers` / `method`, если обновление не сводится к простому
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

## Вопросы безопасности {#security-considerations}

- **Хранилище по умолчанию — память** (безопасность по умолчанию). Выбирайте
  `LocalTokenStorage` только тогда, когда необходимо сохранение сессии между
  перезагрузками, и учитывайте, что токены в `localStorage` доступны
  любому скрипту на этом же origin (XSS = компрометация токена).
- **HttpOnly-cookie** защищены от XSS, но требуют защиты от CSRF —
  используйте `CookieClientTokenTransport` + `NoopTokenStorage`
  и middleware `csrf` (`createCsrfMiddleware`). Выберите одну
  модель и придерживайтесь её.
- **Не логируйте токены.** Даже на уровне `debug`.
- **Тайм-аут неактивности** важен для общих и публичных компьютеров —
  по умолчанию он составляет 30 минут; для административных интерфейсов делайте его короче.
- **Хуки ротации токенов** (`auth.on('token-refreshed', …)`) позволяют
  отображать обновление сессий на панели мониторинга безопасности.

## Лучшие практики {#best-practices}

- **Один экземпляр `AuthenticationClient` на приложение**, подключённый до
  выполнения каких-либо RPC-вызовов.
- **Привяжите его к транспорту** (`new HttpClient({ url, auth })`),
  чтобы токены передавались автоматически; добавьте `createAuthErrorMiddleware`
  для обновления при статусе 401.
- **Используйте реальное значение `expiresAt`** (через
  `context.token.expiresAt` результата), чтобы `autoRefresh` срабатывал проактивно,
  а не после одного неудачного запроса в каждом цикле.
- **`crossTabSync: { enabled: true }`**, если у вас нет
  конкретной причины не делать этого.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и `localStorage`.** Выберите одну
  транспортную модель; смешивание подходов приводит к ошибкам обновления и очистки.
- **Попытка использовать `AuthManager` / `setTokens`.** Их не
  существует — используйте `AuthenticationClient` + `setAuth` / `clearAuth`.

## Смотрите также {#see-also}

- [Аутентификация в netron-react](./react.md#authentication) — React-провайдер и защитники (guards)
- [Промежуточное ПО (Middleware)](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Аутентификация в режиме cookie](../../auth/index.md) — модель cookie для закрытой платформы
