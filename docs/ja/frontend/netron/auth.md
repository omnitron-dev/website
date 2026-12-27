---
sidebar_position: 7
id: "ja/frontend/netron/auth"
slug: "/ja/docs/frontend/netron/auth"
title: "認証クライアント"
description: "AuthenticationClient — トークン保存、自動リフレッシュ、タブ間同期、無操作タイムアウト。"
locale: "ja"
canonicalId: "frontend/netron/auth"
canonicalSha256: "6cfb556ff018bfde"
---

# 認証クライアント {#auth-client}

:::info
フレームワーク全体の認可モデル（パーミッション文字列、ABAC、RLS ブリッジ）については、[認証と認可](../../auth/index.md)からご覧ください。このページは、ブラウザー側の**トークンライフサイクル**に関するリファレンスです。
:::

`AuthenticationClient`（`@omnitron-dev/netron-browser` から提供）は、トークンの保存場所、リフレッシュのタイミング、タブ間でのサインイン／サインアウトの伝播方法、およびアイドル状態のセッションをタイムアウトさせるタイミングといったブラウザー側の認証状態を管理します。

トランスポートクライアント（HTTP または WebSocket）にアタッチすることで、すべての RPC 呼び出しにトークンが付与され、401 応答時には自動的にリフレッシュが実行されます。React アプリでは通常 netron-react の [`AuthProvider`](./react.md#authentication) でラップして使用しますが、クライアント単体でも動作します。

`packages/netron-browser/src/auth/` を対象に検証済みです。

## 接続設定 {#wiring}

`AuthenticationClient` をトランスポートクライアントに渡します。クライアントがすべてのリクエストにトークンを付与し、組み込みの `auth-error-handler` ミドルウェアが 401 応答時にリフレッシュとリトライを実行します：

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

> `AuthenticationClient` が実際のクラス名です。`AuthManager`、`setTokens`、`clear()` は存在しません。`setAuth()` / `clearAuth()` / `logout()` および `getToken()` を使用してください。

## コンストラクターオプション {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — すべてのフィールドは省略可能です：

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` インスタンス（後述）。**デフォルトでセキュア**（localStorage ではなくメモリ）。 |
| `storageKey` | `'netron_auth_token'` | 簡易設定：`storage` を省略し `storageKey` を指定すると、`LocalTokenStorage(storageKey)` が作成されます |
| `autoRefresh` | `true` | 有効期限前にリフレッシュをスケジュールします |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` の何ミリ秒前にリフレッシュするか |
| `autoAttach` | `true` | 送信リクエストにトークンを自動付与します |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | 無操作時の自動サインアウト設定 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | タブ間でサインイン／サインアウトを同期します |
| `transport` | — | トークン伝送方式（Bearer / Cookie / Hybrid — 後述） |

## ストレージバックエンド {#storage-backends}

`storage` には（文字列ではなく）`TokenStorage` **インスタンス**を指定します。`@omnitron-dev/netron-browser` には 4 つの実装が含まれています：

| クラス | 保持範囲 | ユースケース |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | なし（リロードで消去） | **デフォルト。** 最高レベルのセキュリティ；リロード時にユーザーが再認証を行います |
| `LocalTokenStorage(key?)` | タブを閉じる + リロード | 長期セッション；ほとんどのアプリ向け |
| `SessionTokenStorage(key?)` | タブを閉じるまで（タブごと） | 「ログイン状態を保持する」がオフの場合 |
| `NoopTokenStorage` | — | Cookie モード — ブラウザーが HttpOnly Cookie を保持し、クライアント側には何も保存しません |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` インターフェースは、`getToken() / setToken() / removeToken() / hasToken()` に加えて、汎用的な `getValue() / setValue() / removeValue()` を備えています（クライアントはトークンと併せてシリアライズされたコンテキストを永続化します）。

### トークントランスポート（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

サーバーへのトークン送信方法は、差し替え可能な `IClientTokenTransport`（T#176）として定義されています。`transport` にいずれかを渡してください：

| トランスポート | 送信内容 | 用途 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` ヘッダー（WS では `+ ?token=`） | デフォルトの Bearer トークンモデル |
| `CookieClientTokenTransport` | なし — `credentials: 'include'` を設定し、ブラウザーが HttpOnly Cookie を送信します | Cookie モード認証（`NoopTokenStorage` と組み合わせて使用） |
| `HybridClientTokenTransport` | 両方 — Cookie 認証情報 + Bearer ヘッダー | 移行期間／デュアルモード |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## トークンとレスポンス形式 {#token--result-shapes}

認証完了後、クライアントに `AuthResult`（サーバーの認証タスクが返す形式）を渡します：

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

`setAuth(result)` は `metadata.accessToken` からアクセストークンを、`metadata.refreshToken` からリフレッシュトークンを読み取り、事前リフレッシュのために `context.token.expiresAt` を使用します。完全な結果オブジェクトではなくトークン単体を設定する場合は、`setToken(token, context?)` を使用してください。

## 自動リフレッシュフロー {#auto-refresh-flow}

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

事前リフレッシュ（`autoRefresh` + `refreshThreshold`）は時刻のずれや低速ネットワークをカバーし、リアクティブな `auth-error-handler` ミドルウェアはリクエストの途中で期限切れとなった際のリフレッシュをカバーします。

### 同時リクエストの重複排除 {#concurrent-request-deduplication}

`refreshToken()` は単一の共有 `refreshPromise` を介して同時呼び出しを集約します。複数のリクエストが同時に 401 を返した場合でも、それぞれがエンドポイントを呼び出すのではなく、1 回のリフレッシュ呼び出しを共有します。

## タブ間同期 {#cross-tab-sync}

`crossTabSync: { enabled: true }` を指定すると、あるタブでのサインイン／サインアウトがストレージの `storage` イベントを介して他のタブへ伝播します（クライアントは `crossTabSync.syncKey` にレコードを書き込みます）：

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

（実行時は `enableCrossTabSync()` / `disableCrossTabSync()` で切り替えられます。）タブ間認証同期は `storage` イベントを使用しており、別途提供されるマルチタブ WebSocket リーダー選出機能とは無関係です。

## 無操作タイムアウト {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

タイムアウトが経過すると、クライアントは `'inactivity'` を発行し、（指定されている場合は）`onInactivity` を呼び出した後、`clearAuth()` を実行します。アプリ内で反応するにはイベントを購読してください：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## イベント購読 {#event-subscriptions}

`on(event, handler)` で購読し、`off(event, handler)` で購読を解除します。イベントタイプは次の 6 種類です：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 統合 {#react-integration}

netron-react の `AuthProvider` は認証ライフサイクルをラップし、`useAuth()` を公開します。サインインはプロバイダーの `onLogin` ハンドラーを通じて実行され、コンポーネントは `login` / `logout` を呼び出します（プロバイダー API の詳細は [netron-react 認証セクション](./react.md#authentication)を参照してください）：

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

`useAuth()` は `{ isAuthenticated, user, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します。

### ルートガード {#route-guards}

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

`<AuthGuard>` は認証済みの場合に子要素をレンダリングし、未認証の場合は `fallback` を表示します（`redirectTo` も指定可能です）。`<GuestGuard>` はその逆の動作をします。`<RoleGuard role="…">` / `<PermissionGuard permission="…">` は RBAC に基づいてアクセスを制御します。

### ロールによるコンテンツ制御 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` はコンテキストの `roles` をチェックし、`hasAnyRole(roles)` / `hasAllRoles(roles)` は配列での判定に対応します。

## 2FA を伴うサインインフロー {#sign-in-flow-with-2fa}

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

2 段階フローにより、必要になるまでパスワードフォームに 2FA 入力欄を表示せずに済みます。（React 経由では `useAuth().login(values)` の使用を推奨します。プロバイダーの `onLogin` を実行し、`setAuth` を自動的に呼び出してくれます。）

## WebAuthn / パスキーによるサインインフロー {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

クライアントは認証元を意識しないため、どの方式であっても `setAuth` は同じ方法で結果を保存します。

## プログラムからのトークンアクセス（上級者向け） {#programmatic-token-access-advanced}

```typescript
const token   = auth.getToken();              // string | undefined (synchronous)
const isAuth  = auth.isAuthenticated();
const context = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

RPC クライアント外での直接的な `fetch` 呼び出し（ファイルアップロード、サードパーティ製 SDK など）に便利です。`getAuthHeaders()` をリクエストにマージして使用してください。

## カスタムリフレッシュ {#custom-refresh}

`refreshConfig` はリフレッシュリクエストの形式を設定します。リフレッシュが単純な `POST { refreshToken }` ではない場合は、`buildBody` / `headers` / `method` を使用してください：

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

## セキュリティ上の考慮事項 {#security-considerations}

- **デフォルトのストレージはメモリ** — デフォルトでセキュアな設計です。リロードをまたいだ永続化が必要な場合にのみ `LocalTokenStorage` をオプトインし、localStorage 内のトークンは同一オリジン上のあらゆるスクリプトから参照可能である（XSS = トークン漏洩）ことを理解した上で使用してください。
- **HttpOnly Cookie** は XSS に対して耐性がありますが、CSRF 対策が必要です。`CookieClientTokenTransport` + `NoopTokenStorage` と `csrf` ミドルウェア（`createCsrfMiddleware`）を組み合わせてください。いずれか 1 つのモデルを選択して統一してください。
- **トークンをログに出力しないでください。** `debug` レベルであっても出力しないようにしてください。
- **無操作タイムアウト**は共有・公共のコンピューターにおいて重要です。デフォルトは 30 分ですが、管理画面などでは短く設定してください。
- **トークンローテーションフック**（`auth.on('token-refreshed', …)`）を使用すると、セキュリティダッシュボードにセッションのローテーション状況を表示できます。

## ベストプラクティス {#best-practices}

- **アプリごとに 1 つの `AuthenticationClient`** を用意し、RPC 呼び出しが発生する前に接続しておくこと。
- **トランスポートにアタッチ**（`new HttpClient({ url, auth })`）してトークンが自動的に送信されるようにし、401 時のリフレッシュのために `createAuthErrorMiddleware` を追加すること。
- **実際の `expiresAt` を使用**（レスポンスの `context.token.expiresAt` 経由）し、サイクルごとに 1 回失敗リクエストが発生するのではなく、`autoRefresh` が事前に動作するようにすること。
- 特別な理由がない限り **`crossTabSync: { enabled: true }`** を有効にしておくこと。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存すること。** トランスポートモデルは 1 つに絞ってください。混在させるとリフレッシュやクリア処理のバグの原因になります。
- **`AuthManager` / `setTokens` を呼び出そうとすること。** これらは存在しません。正しくは `AuthenticationClient` と `setAuth` / `clearAuth` です。

## 関連項目 {#see-also}

- [netron-react 認証](./react.md#authentication) — React プロバイダーとガード
- [ミドルウェア](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie モード認証](../../auth/index.md) — クローズドプラットフォーム向け Cookie モデル
