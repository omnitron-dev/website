---
sidebar_position: 7
id: "ru/frontend/netron/auth"
slug: "/ru/docs/frontend/netron/auth"
title: "Клиент аутентификации"
description: "AuthenticationClient — хранение токенов, автообновление, синхронизация между вкладками, тайм-аут неактивности."
locale: "ru"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# Клиент аутентификации {#auth-client}

:::info
Для изучения общей модели авторизации фреймворка (строки прав доступа,
ABAC, мост RLS) начните с раздела [Аутентификация и авторизация](../../auth/index.md).
Эта страница представляет собой справочник по **жизненному циклу токена** на стороне браузера.
:::

`AuthenticationClient` (из `@omnitron-dev/netron-browser`) управляет состоянием
аутентификации на стороне браузера: где хранится токен, когда его обновлять,
как распространять вход и выход между вкладками и когда завершать
неактивную сессию по тайм-ауту.

Вы подключаете его к транспортному клиенту (HTTP или WebSocket), чтобы каждый
RPC-вызов передавал токен, а при ответе 401 автоматически запускалось обновление.
В React-приложениях он обычно обёрнут в [`AuthProvider`](./react.md#authentication)
из netron-react — но клиент работает и автономно.

Проверено на основе `packages/netron-browser/src/auth/`.

## Подключение {#wiring}

Передайте `AuthenticationClient` транспортному клиенту. Клиент добавляет токен
к каждому запросу, а встроенное middleware `auth-error-handler` выполняет
обновление и повторный запрос при ошибке 401:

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

> `AuthenticationClient` — это реальный класс; в нём нет `AuthManager`,
> `setTokens` и `clear()`. Используйте `setAuth()` / `clearAuth()` / `logout()`
> и `getToken()`.

## Параметры конструктора {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — все поля необязательны:

| Параметр | По умолчанию | Примечания |
| -------- | ------------ | ---------- |
| `storage` | `new MemoryTokenStorage()` | Экземпляр `TokenStorage` (см. ниже). **Безопасность по умолчанию** — память, а не localStorage. |
| `storageKey` | `'netron_auth_token'` | Удобная опция: если `storage` не указан, но задан `storageKey`, создаётся `LocalTokenStorage(storageKey)` |
| `autoRefresh` | `true` | Планировать обновление до истечения срока действия |
| `refreshThreshold` | `5 * 60_000` | Обновлять за указанное количество мс до `expiresAt` |
| `autoAttach` | `true` | Добавлять токен к исходящим запросам |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | Автовыход при бездействии |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | Синхронизация входа и выхода между вкладками |
| `transport` | — | Стратегия передачи токена (Bearer / Cookie / Hybrid — см. ниже) |

## Хранилища токенов {#storage-backends}

Параметр `storage` принимает **экземпляр** `TokenStorage` (а не строку).
В составе `@omnitron-dev/netron-browser` поставляются четыре реализации:

| Класс | Переживает | Сценарий использования |
| ----- | ---------- | ---------------------- |
| `MemoryTokenStorage` | ничего (очищается при перезагрузке) | **По умолчанию.** Максимальная безопасность; пользователь повторно аутентифицируется при перезагрузке |
| `LocalTokenStorage(key?)` | закрытие вкладки + перезагрузку | Долгоживущие сессии; большинство приложений |
| `SessionTokenStorage(key?)` | закрытие вкладки (для каждой вкладки отдельно) | Режим «Не запоминать меня» |
| `NoopTokenStorage` | — | Режим cookie — браузер хранит HttpOnly-cookie, на стороне клиента ничего не сохраняется |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

Интерфейс `TokenStorage` включает методы `getToken() / setToken() /
removeToken() / hasToken()`, а также универсальные `getValue() / setValue() /
removeValue()` (клиент сохраняет сериализованный контекст вместе с токеном).

### Транспорты токенов (Bearer / Cookie / Hybrid) {#token-transports-bearer--cookie--hybrid}

Способ доставки токена на сервер задаётся подключаемым
`IClientTokenTransport` (T#176). Передайте нужный экземпляр в параметре `transport`:

| Транспорт | Отправляет | Использование |
| --------- | ---------- | ------------- |
| `BearerClientTokenTransport` | заголовок `Authorization: Bearer <token>` (+ `?token=` в WS) | Модель с bearer-токеном по умолчанию |
| `CookieClientTokenTransport` | ничего — устанавливает `credentials: 'include'`, чтобы браузер отправлял HttpOnly-cookie | Аутентификация в режиме cookie (в паре с `NoopTokenStorage`) |
| `HybridClientTokenTransport` | оба варианта — учётные данные cookie + заголовок bearer | Миграция / двойной режим |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## Форматы токена и результата аутентификации {#token--result-shapes}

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

`setAuth(result)` считывает токен доступа из `metadata.accessToken` и
refresh-токен из `metadata.refreshToken`, а также использует
`context.token.expiresAt` для упреждающего обновления. Для передачи только
токена (без полного результата) используйте `setToken(token, context?)`; вызов
`setToken` сбрасывает любой предыдущий refresh-токен и выполняет ротацию
`sessionId` при смене пользователя или непрозрачного токена.

## Механизм автообновления {#auto-refresh-flow}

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

Упреждающее обновление (`autoRefresh` + `refreshThreshold`) компенсирует
расхождение часов и медленную сеть; реактивное middleware `auth-error-handler`
обрабатывает ситуацию, когда срок действия истёк прямо во время запроса.

### Дедупликация одновременных запросов и изоляция сессий {#concurrent-request-deduplication}

`refreshToken()` объединяет одновременные вызовы только тогда, когда они
используют **один и тот же refresh-токен**. Если во время выполнения обновления
происходит выход из системы, замена сессии (`setAuth` / `clearAuth`) или
изменение токена, `AuthenticationClient` прерывает устаревший запрос `fetch` и
завершает вызовы старого обновления результатом
`{ success: false, error: 'Token refresh superseded' }`.

Каждый переход между сессиями увеличивает значение `auth.getSessionRevision()`
(обычное обновление токена того же пользователя сохраняет ревизию неизменной).
`HttpClient`, `WebSocketClient` и `createAuthErrorMiddleware` фиксируют
`auth:revision` перед отправкой запроса: если сессия изменяется до отправки,
вызов прерывается с `AbortError` (`'Session changed'`), а запоздавший ответ
`401` от предыдущей сессии никогда не очищает и не повторяет запросы в новой
сессии.

### Отслеживание изменений области аутентификации (`watchAuthScope`) {#watching-auth-scope-changes}

Используйте `watchAuthScope(auth, onChange)` (экспортируется из
`@omnitron-dev/netron-browser`), чтобы очищать состояние приложения или кэша при
изменении действующей личности пользователя или области разрешений, не
сбрасывая его при обычном обновлении токена в рамках той же области:

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` подписывается на события `'authenticated'`, `'unauthenticated'` и
`'cross-tab-sync'`, сравнивает `[sessionId, userId, roles, permissions, scopes,
token.type, token.issuer, token.audience]` и консервативно срабатывает для
непрозрачных токенов (при отсутствии `sessionId` или `userId`) или при непустом
`context.metadata`. `NetronReactClient` и `MultiBackendClient` подключают
`watchAuthScope` автоматически.

## Синхронизация между вкладками {#cross-tab-sync}

При включённой опции `crossTabSync: { enabled: true }` вход и выход в одной
вкладке распространяются на остальные через событие `storage` (клиент
записывает запись по ключу `crossTabSync.syncKey`):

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

(`enableCrossTabSync()` / `disableCrossTabSync()` позволяют включать и отключать
синхронизацию во время выполнения.) При получении события межвкладочной
синхронизации принимающая вкладка сбрасывает своё локальное состояние в
неаутентифицированное перед восстановлением из хранилища и обнуляет таймер
неактивности. Межвкладочная синхронизация аутентификации использует события
`storage`; отдельная функция выбора лидера WebSocket между вкладками с этим не
связана.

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
`onInactivity` (если задан), а затем `clearAuth()`. Подпишитесь на событие,
чтобы обработать его в своём приложении:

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
предоставляет хук `useAuth()`. Вход выполняется через обработчик `onLogin`
провайдера; компоненты вызывают `login` / `logout` (полный API провайдера см. в
[разделе об аутентификации netron-react](./react.md#authentication)):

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

`<AuthGuard>` отображает дочерние элементы при наличии аутентификации, иначе —
свой `fallback` (а также поддерживает `redirectTo`); `<GuestGuard>` работает
обратным образом. `<RoleGuard role="…">` / `<PermissionGuard permission="…">`
ограничивают доступ на основе RBAC.

### Контент с проверкой ролей {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` проверяет массив `roles` в контексте; `hasAnyRole(roles)` /
`hasAllRoles(roles)` предназначены для проверки нескольких ролей.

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

Двухэтапный сценарий позволяет не показывать поле для 2FA-кода в форме ввода
пароля до тех пор, пока оно не понадобится. (В React предпочтительнее
использовать `useAuth().login(values)` — он сам вызывает `onLogin` провайдера и
`setAuth`.)

## Сценарий входа с WebAuthn / passkey {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

Для клиента источник данных не важен — `setAuth` сохраняет результат одинаково
независимо от способа входа.

## Программный доступ к токену (продвинутый уровень) {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

Это полезно для прямых вызовов `fetch` вне RPC-клиента (загрузка файлов,
сторонние SDK) — просто добавьте `getAuthHeaders()` в заголовки вашего запроса.

## Настраиваемое обновление токена {#custom-refresh}

`refreshConfig` настраивает запрос обновления — используйте `buildBody` /
`headers` / `method`, если обновление отличается от обычного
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

## Рекомендации по безопасности {#security-considerations}

- **Хранилище по умолчанию — память** — безопасность по умолчанию. Выбирайте
  `LocalTokenStorage` только тогда, когда вам нужно сохранять сессию после
  перезагрузки страницы, и учитывайте, что токены в localStorage доступны любому
  скрипту на этом домене (XSS = компрометация токена).
- **HttpOnly-cookie** защищены от XSS, но требуют защиты от CSRF — используйте
  `CookieClientTokenTransport` + `NoopTokenStorage` и middleware `csrf`
  (`createCsrfMiddleware`). Выберите одну модель и придерживайтесь её.
- **Не логируйте токены.** Даже на уровне `debug`.
- **Тайм-аут неактивности** важен для общих и публичных компьютеров — по
  умолчанию он составляет 30 минут; для административных интерфейсов задавайте
  меньшее значение.
- **Хуки ротации токенов** (`auth.on('token-refreshed', …)`) позволяют
  отображать обновление сессий на панели безопасности.

## Лучшие практики {#best-practices}

- **Один `AuthenticationClient` на приложение**, подключённый до выполнения
  любых RPC-вызовов.
- **Подключайте его к транспорту** (`new HttpClient({ url, auth })`), чтобы
  токены передавались автоматически; добавьте `createAuthErrorMiddleware` для
  обновления при ошибке 401.
- **Используйте реальное значение `expiresAt`** (через
  `context.token.expiresAt` в результате), чтобы `autoRefresh` срабатывал
  упреждающе, а не после каждого первого неудачного запроса в цикле.
- **Оставляйте `crossTabSync: { enabled: true }`**, если нет веской причины
  отключать синхронизацию.

## Антипаттерны {#anti-patterns}

- **Хранение токенов одновременно в cookie и в localStorage.** Выберите одну
  транспортную модель; смешение подходов приводит к ошибкам при обновлении и
  очистке токена.
- **Попытки использовать `AuthManager` / `setTokens`.** Их не существует —
  используйте `AuthenticationClient` и `setAuth` / `clearAuth`.

## См. также {#see-also}

- [Аутентификация netron-react](./react.md#authentication) — React-провайдер и защитники маршрутов
- [Middleware](./middleware.md) — `createAuthMiddleware`, `createAuthErrorMiddleware`, `createCsrfMiddleware`
- [Аутентификация в режиме cookie](../../auth/index.md) — модель cookie для закрытой платформы
