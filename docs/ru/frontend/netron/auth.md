---
sidebar_position: 7
id: "ru/frontend/netron/auth"
slug: "/ru/docs/frontend/netron/auth"
title: "Клиент аутентификации"
description: "AuthenticationClient — хранение токенов, автообновление, синхронизация между вкладками и тайм-аут неактивности."
locale: "ru"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# Клиент аутентификации {#auth-client}

:::info
Общая для всего фреймворка модель авторизации (строки разрешений,
ABAC, мост RLS) описана в разделе [Аутентификация и авторизация](../../auth/index.md).
Эта страница представляет собой справочник по **жизненному циклу токена** на стороне браузера.
:::

`AuthenticationClient` (из `@omnitron-dev/netron-browser`)
управляет состоянием аутентификации на стороне браузера: где хранится токен,
когда выполнять обновление, как распространять вход и выход между вкладками и
когда завершать неактивную сессию по тайм-ауту.

Вы подключаете его к транспортному клиенту (HTTP или WebSocket), чтобы каждый
RPC-вызов передавал токен, а обновление запускалось автоматически при ответе
401. В React-приложениях он обычно обёрнут в [`AuthProvider`](./react.md#authentication)
из netron-react, однако клиент может работать и самостоятельно.

Проверено по `packages/netron-browser/src/auth/`.

## Подключение {#wiring}

Передайте `AuthenticationClient` в транспортный клиент. Клиент
будет прикреплять токен к каждому запросу, а встроенное middleware
`auth-error-handler` выполнит обновление токена и повторный запрос при ошибке 401:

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

> `AuthenticationClient` — это реальный класс; в библиотеке нет
> `AuthManager`, `setTokens` и `clear()`. Используйте `setAuth()` /
> `clearAuth()` / `logout()` и `getToken()`.

## Параметры конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — все поля необязательны:

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `storage` | `new MemoryTokenStorage()` | Экземпляр `TokenStorage` (см. ниже). **Безопасность по умолчанию** — хранение в памяти, а не в localStorage. |
| `storageKey` | `'netron_auth_token'` | Для удобства: если `storage` не задан, но указан `storageKey`, создаётся `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Планировать обновление до истечения срока действия |
| `refreshThreshold` | `5 * 60_000` | Обновлять за указанное количество мс до `expiresAt` |
| `autoAttach` | `true` | Прикреплять токен к исходящим запросам |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автоматический выход при бездействии |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронизировать вход и выход между вкладками |
| `transport` | — | Стратегия передачи токена (Bearer / Cookie / Hybrid — см. ниже) |

## Хранилища токенов {#storage-backends}

`storage` принимает **экземпляр** `TokenStorage` (а не строку).
В `@omnitron-dev/netron-browser` поставляются четыре реализации:

| Класс | Сохраняется при | Сценарий использования |
| ----- | --------------- | ---------------------- |
| `MemoryTokenStorage` | ни при чём (очищается при перезагрузке) | **По умолчанию.** Максимальная безопасность; при перезагрузке пользователю нужно войти снова |
| `LocalTokenStorage(key?)` | закрытии вкладки и перезагрузке | Долгоживущие сессии; большинство приложений |
| `SessionTokenStorage(key?)` | обновлении страницы (в пределах вкладки) | Режим «Не запоминать меня» |
| `NoopTokenStorage` | — | Режим cookie — браузер хранит HttpOnly-cookie, на стороне клиента ничего не сохраняется |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Интерфейс `TokenStorage` включает методы `getToken() / setToken() /
removeToken() / hasToken()`, а также универсальные `getValue() / setValue()
/ removeValue()` (клиент сохраняет сериализованный контекст
рядом с токеном).

### Транспорты токенов (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Способ доставки токена на сервер определяется подключаемым интерфейсом
`IClientTokenTransport` (T#176). Передайте реализацию в параметре `transport`:

| Транспорт | Отправляет | Применение |
| --------- | ---------- | ---------- |
| `BearerClientTokenTransport` | заголовок `Authorization: Bearer <token>` (+ `?token=` в WS) | Модель по умолчанию с bearer-токеном |
| `CookieClientTokenTransport` | ничего — задаёт `credentials: 'include'`, чтобы браузер отправлял HttpOnly-cookie | Аутентификация на основе cookie (в паре с `NoopTokenStorage`) |
| `HybridClientTokenTransport` | оба варианта — учётные данные cookie + заголовок bearer | Миграция / гибридный режим |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Структура токенов и результата аутентификации {#token--result-shapes}

После аутентификации вы передаёте клиенту объект `AuthResult` (структуру,
которую возвращает серверная задача аутентификации):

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

`setAuth(result)` считывает access-токен из
`metadata.accessToken`, refresh-токен из `metadata.refreshToken`
и использует `context.token.expiresAt` для
упреждающего обновления. Чтобы задать только токен (без полного объекта результата), используйте
`setToken(token, context?)`.

## Автообновление токена {#auto-refresh-flow}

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

Упреждающее обновление (`autoRefresh` + `refreshThreshold`) нивелирует расхождение часов
и медленную сеть; реактивное middleware `auth-error-handler`
обрабатывает случаи, когда токен истёк уже во время выполнения запроса.

### Дедупликация параллельных запросов {#concurrent-request-deduplication}

`refreshToken()` объединяет параллельные вызовы через единый общий
`refreshPromise`: несколько запросов, одновременно получивших 401,
используют один вызов обновления вместо множества обращений к конечной точке.

## Синхронизация между вкладками {#cross-tab-sync}

При `crossTabSync: { enabled: true }` вход и выход в одной
вкладке передаются в остальные через событие хранилища `storage` (клиент
записывает маркер в `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` переключают её во время
выполнения.) Межвкладочная синхронизация аутентификации использует события `storage`;
отдельная функция выбора лидера WebSocket между вкладками с ней не связана.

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

Когда тайм-аут истекает, клиент генерирует событие `'inactivity'`, вызывает
`onInactivity` (если задан), а затем `clearAuth()`. Подпишитесь, чтобы реагировать
в вашем приложении:

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## Подписка на события {#event-subscriptions}

Подписывайтесь с помощью `on(event, handler)` и отписывайтесь через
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

`AuthProvider` из netron-react оборачивает жизненный цикл аутентификации и
предоставляет хук `useAuth()`. Вход выполняется через обработчик
`onLogin` провайдера; компоненты вызывают `login` / `logout` (полный API
провайдера см. в [разделе аутентификации netron-react](./react.md#authentication)):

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

`useAuth()` возвращает `{ isAuthenticated, user, login, logout,
refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole,
hasAllRoles }`.

### Защита маршрутов {#route-guards}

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

`<AuthGuard>` отображает дочерние элементы, если пользователь аутентифицирован, иначе — свой
`fallback` (и может выполнить `redirectTo`); `<GuestGuard>` работает наоборот.
`<RoleGuard role="…">` / `<PermissionGuard permission="…">` ограничивают доступ
на основе RBAC.

### Контент с проверкой ролей {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` проверяет массив `roles` из контекста; `hasAnyRole(roles)`
и `hasAllRoles(roles)` предназначены для проверки нескольких ролей.

## Сценарий входа с 2FA {#sign-in-flow-with-2fa}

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

Двухэтапный сценарий не показывает поле ввода 2FA в форме пароля,
пока оно не потребуется. (При использовании React лучше вызывать `useAuth().login(values)` —
он запускает `onLogin` провайдера и автоматически вызывает `setAuth`.)

## Сценарий входа с WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Клиенту не важен способ входа — `setAuth` сохраняет
результат одинаково независимо от выбранного метода.

## Программный доступ к токену (для продвинутого использования) {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Полезно для прямых вызовов `fetch` вне RPC-клиента (загрузка
файлов, сторонние SDK) — добавьте `getAuthHeaders()` в заголовки вашего
запроса.

## Пользовательское обновление токена {#custom-refresh}

`refreshConfig` настраивает запрос обновления: используйте `buildBody`,
`headers` и `method`, если обновление не сводится к простому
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

## Соображения безопасности {#security-considerations}

- **Хранилище по умолчанию — память** (безопасность по умолчанию). Переключайтесь на
  `LocalTokenStorage` только при необходимости сохранять сессию после
  перезагрузки и учитывайте, что токены в localStorage доступны
  любому скрипту на том же origin (XSS = компрометация токена).
- **HttpOnly-cookie** защищены от XSS, но требуют защиты от
  CSRF — используйте `CookieClientTokenTransport` + `NoopTokenStorage`
  и middleware `csrf` (`createCsrfMiddleware`). Выберите одну
  модель и придерживайтесь её.
- **Не логируйте токены.** Даже на уровне `debug`.
- **Тайм-аут неактивности** важен для общих и публичных компьютеров —
  по умолчанию 30 минут; для административных интерфейсов делайте его короче.
- **Хуки ротации токенов** (`auth.on('token-refreshed', …)`) позволяют
  отображать события обновления сессии на панели безопасности.

## Рекомендации {#best-practices}

- **Один `AuthenticationClient` на приложение**, подключённый до выполнения каких-либо
  RPC-вызовов.
- **Подключите его к транспорту** (`new HttpClient({ url, auth })`),
  чтобы токены передавались автоматически; добавьте `createAuthErrorMiddleware`
  для обновления при 401.
- **Передавайте реальный `expiresAt`** (через
  `context.token.expiresAt` в результате), чтобы `autoRefresh` срабатывал упреждающе,
  а не после одного неудачного запроса в каждом цикле.
- **Включите `crossTabSync: { enabled: true }`**, если нет
  веских причин отключать синхронизацию.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и в localStorage.** Выберите одну
  модель транспорта; смешивание подходов приводит к ошибкам обновления и очистки.
- **Попытки использовать `AuthManager` / `setTokens`.** Их не
  существует — используйте `AuthenticationClient` и методы `setAuth` / `clearAuth`.

## См. также {#see-also}

- [Аутентификация в netron-react](./react.md#authentication) — React-провайдер и компоненты защиты маршрутов
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Аутентификация в режиме cookie](../../auth/index.md) — модель cookie для закрытой платформы
