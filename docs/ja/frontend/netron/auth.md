---
sidebar_position: 7
id: "ja/frontend/netron/auth"
slug: "/ja/docs/frontend/netron/auth"
title: "認証クライアント"
description: "AuthenticationClient — トークンストレージ、自動リフレッシュ、タブ間同期、非アクティブタイムアウトについて解説します。"
locale: "ja"
canonicalId: "frontend/netron/auth"
canonicalSha256: "d1d4e9953aa810c5"
---

# 認証クライアント {#auth-client}

:::info
フレームワーク全体の認可モデル（権限文字列、ABAC、RLS ブリッジ）については、[認証と認可](../../auth/index.md)からご覧ください。
このページは、ブラウザー側の**トークンライフサイクル**に関するリファレンスです。
:::

`AuthenticationClient`（`@omnitron-dev/netron-browser` から提供）は、トークンの保存場所、リフレッシュのタイミング、タブ間でのサインイン／サインアウトの伝播方法、およびアイドルセッションをタイムアウトさせるタイミングといったブラウザー側の認証状態を管理します。

これをトランスポートクライアント（HTTP または WebSocket）にアタッチすることで、すべての RPC 呼び出しにトークンが付与され、401 応答時には自動的にリフレッシュが実行されます。React アプリでは通常 netron-react の [`AuthProvider`](./react.md#authentication) でラップして使用しますが、クライアント単体でも動作します。

`packages/netron-browser/src/auth/` に基づいて検証済みです。

## 組み込み方 {#wiring}

`AuthenticationClient` をトランスポートクライアントに渡します。クライアントはすべてのリクエストにトークンを付与し、組み込みの `auth-error-handler` ミドルウェアが 401 時にリフレッシュとリトライを行います。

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

> 実際のクラスは `AuthenticationClient` です。`AuthManager`、`setTokens`、`clear()` といった API は存在しません。`setAuth()` / `clearAuth()` / `logout()` および `getToken()` を使用してください。

## コンストラクタオプション {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — すべてのフィールドは任意です。

| オプション | デフォルト | 備考 |
| ---------- | ---------- | ---- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` インスタンス（後述）。**セキュアバイデフォルト** — `localStorage` ではなくメモリに保存します。 |
| `storageKey` | `'netron_auth_token'` | 利便性のためのオプション：`storage` を省略して `storageKey` を指定すると、`LocalTokenStorage(storageKey)` が作成されます |
| `autoRefresh` | `true` | 有効期限前にリフレッシュをスケジュールします |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` の何ミリ秒前にリフレッシュするか |
| `autoAttach` | `true` | 送信リクエストにトークンを付与します |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | アイドル時の自動サインアウト |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | タブ間でサインイン／サインアウトを同期します |
| `transport` | — | トークントランスポート戦略（Bearer / Cookie / Hybrid — 後述） |

## ストレージバックエンド {#storage-backends}

`storage` には文字列ではなく `TokenStorage` の**インスタンス**を指定します。`@omnitron-dev/netron-browser` には 4 つの実装が含まれています。

| クラス | 永続性 | ユースケース |
| ------ | ------ | ------------ |
| `MemoryTokenStorage` | 保持されない（リロードで消去） | **デフォルト。** 最高レベルのセキュリティ。リロード時に再認証が必要です |
| `LocalTokenStorage(key?)` | タブを閉じる操作 + リロード後も保持 | 長期セッション向け。ほとんどのアプリで使用されます |
| `SessionTokenStorage(key?)` | タブを閉じるまで保持（タブ単位） | 「ログイン状態を保持しない」場合 |
| `NoopTokenStorage` | — | Cookie モード — ブラウザーが HttpOnly Cookie を保持し、クライアント側には何も保存しません |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` インターフェースは `getToken() / setToken() / removeToken() / hasToken()` に加え、汎用の `getValue() / setValue() / removeValue()` を備えています（クライアントはトークンとあわせてシリアライズされたコンテキストも永続化します）。`LocalTokenStorage` および `SessionTokenStorage` はベストエフォートで動作し、ストレージへの書き込み失敗（プライベートブラウジングの制限や容量超過など）は例外をスローせず、サイレントに無視されます。

### トークントランスポート（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

サーバーへのトークン送信方式は、差し替え可能な `IClientTokenTransport`（T#176）として実装されています。いずれかを `transport` に渡します。

| トランスポート | 送信内容 | オプション / 用途 |
| -------------- | -------- | ----------------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` ヘッダー（WS では `+ ?token=`） | デフォルトの Bearer トークンモデル。`{ headerName?, tokenPrefix?, wsQueryParam? }` を受け取ります |
| `CookieClientTokenTransport` | 送信なし — `credentials: 'include'` を設定し、ブラウザーが HttpOnly Cookie を送信するようにします | Cookie モード認証（`NoopTokenStorage` と組み合わせて使用）。`{ credentials? }` を受け取ります |
| `HybridClientTokenTransport` | 両方 — Cookie の認証情報 + Bearer ヘッダー | 移行／デュアルモード向け。`{ bearer?, cookie? }` を受け取ります |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Cookie モードにおけるリフレッシュおよびログアウトの注意点"}
`v0.4.45` では、`AuthenticationClient` に組み込まれている `refreshConfig` および `logoutConfig` の `fetch()` 呼び出しは、`transport` の `credentials: 'include'` を**転送しません**。また、クライアント側で保持する `refreshToken` が存在しない場合（`NoopTokenStorage` では常にこの状態になります）、`refreshToken()` は直ちに `{ success: false, error: 'No refresh token available' }` を返します。HttpOnly Cookie モードでは、明示的な `fetch(..., { credentials: 'include' })` または RPC 呼び出しを通じてリフレッシュおよびログアウトを実行し、その後 `auth.setAuth(result)` / `auth.clearAuth()` を呼び出してください。
:::

## トークンと結果の型構造 {#token--result-shapes}

認証後、クライアントに `AuthResult`（サーバーの認証タスクが返す形式）を渡します。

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

`!result.success || !result.context` の場合、`setAuth(result)` はサイレントに何もしません（no-op）。それ以外の場合、`metadata.accessToken`（フォールバックとして `metadata.token`、さらに `context.metadata.token`）からアクセストークンを解決し、`metadata.refreshToken` を読み取り、事前リフレッシュのために `context.token.expiresAt` を使用します。完全な結果オブジェクトではなく単体のトークンを扱う場合は `setToken(token, context?)` を使用してください。空文字列を渡すと `clearAuth()` が呼び出され、同一ユーザーの更新では既存の `refreshToken` と `sessionId` が保持されます。一方、ユーザーの変更または不透明トークン（opaque token）の場合は、以前の `refreshToken` が破棄され、`sessionId` がローテーションされます。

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

事前リフレッシュ（`autoRefresh` + `refreshThreshold`）は時刻のずれや低速ネットワークをカバーし、事後対応の `auth-error-handler` ミドルウェアはリクエストの途中で期限切れが発生したケースをカバーします。

### 同時リクエストの重複排除とセッション分離 {#concurrent-request-deduplication}

`refreshToken()` は、**同じリフレッシュトークン**を共有している場合にのみ同時呼び出しを統合します。リフレッシュの実行中にログアウト、セッションの置き換え（`setAuth` / `clearAuth`）、またはトークンの変更が発生すると、`AuthenticationClient` は置き換えられた `fetch` を中断し、古いリフレッシュの呼び出し元に `{ success: false, error: 'Token refresh superseded' }` を返して解決します。

各セッション遷移によって `auth.getSessionRevision()` がインクリメントされます（通常の同一ユーザーによるリフレッシュではリビジョンは維持されます）。`HttpClient`、`WebSocketClient`、および `createAuthErrorMiddleware` はリクエストを送出する前に `auth:revision` をキャプチャします。送信前にセッションが変更された場合、呼び出しは `AbortError`（`'Session changed'`）で中断され、以前のセッションからの古い `401` によって新しいセッションがクリアされたり、新しいセッションへリトライされたりすることはありません。

### 認証スコープ変更の監視（`watchAuthScope`） {#watching-auth-scope-changes}

通常の同一スコープ内のトークンリフレッシュでは状態をリセットせず、実効的なアイデンティティや付与スコープが変更されたときにのみアプリケーション状態やキャッシュをクリアするには、`watchAuthScope(auth, onChange)`（`@omnitron-dev/netron-browser` からエクスポート）を使用します。

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` は `'authenticated'`、`'unauthenticated'`、および `'cross-tab-sync'` を購読し、`[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]` を比較します。不透明トークン（`sessionId` または `userId` が欠落している場合）や空でない `context.metadata` に対しては、安全側に倒してトリガーされます。`NetronReactClient` と `MultiBackendClient` は `watchAuthScope` を自動的に組み込みます。

## タブ間同期 {#cross-tab-sync}

`crossTabSync: { enabled: true }` を指定すると、あるタブでのサインイン／サインアウトがストレージの `storage` イベントを通じて他のタブに伝播します（クライアントは `crossTabSync.syncKey` にレコードを書き込みます）。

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

（`enableCrossTabSync()` / `disableCrossTabSync()` で実行時に切り替えられます。）タブ間同期イベントを受信したタブは、ストレージから復元する前にローカル状態を未認証状態にリセットし、非アクティブタイマーもリセットします。タブ間認証同期には `storage` イベントが使用され、別途存在するマルチタブ WebSocket リーダー選出機能とは無関係です。

## 非アクティブタイムアウト {#inactivity-timeout}

```typescript
new AuthenticationClient({
  inactivityConfig: {
    timeout: 30 * 60_000,
    events:  ['click', 'keypress', 'mousemove'],   // activity resets the timer
    onInactivity: () => { /* optional callback */ },
  },
});
```

タイムアウトが満了すると、クライアントは `'inactivity'` を発行し、（指定されていれば）`onInactivity` を呼び出した後、`clearAuth()` を実行します。アプリケーション内でイベントを購読して反応するには次のようにします。

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## イベント購読 {#event-subscriptions}

`on(event, handler)` で購読し、`off(event, handler)` で購読解除します。イベントは以下の 6 種類です。

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 連携 {#react-integration}

netron-react の `AuthProvider` は認証ライフサイクルをラップし、`useAuth()` を公開します。サインインはプロバイダーの `onLogin` ハンドラーを通じて実行され、コンポーネントは `login` / `logout` を呼び出します（プロバイダー API の詳細は [netron-react の認証セクション](./react.md#authentication) を参照してください）。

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

`useAuth()` は `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します。

`NetronReactClient` と認証を共有する場合、または `CookieClientTokenTransport`、`HybridClientTokenTransport`、`inactivityConfig`、`crossTabSync` を設定する場合は、`AuthProvider` の `client` prop を通じて既存の `AuthenticationClient` を渡してください（`AuthConfig` が転送するのは `storage: 'local' | 'session' | 'memory'`、`autoRefresh`、`refreshThreshold`、`refreshEndpoint`、`logoutEndpoint` のみです）。また、`AuthProvider` は `onAuthenticated`、`onLogout`、`onError` コールバックも受け付けます。`@omnitron-dev/netron-react/auth` からは、`useAuthRequired`、`useUser`、`useIsAuthenticated`、`<Show>`、`<Hide>` などの関連エクスポートも提供されています。

### ルートガード {#route-guards}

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

`<AuthGuard>` は認証済みの場合に子要素をレンダリングし、それ以外の場合は `fallback` または `loading` 状態を表示します。組み込みの RBAC およびカスタム prop（`roles`、`allRoles`、`permissions`、`allPermissions`、`authorize`）も受け付けます。`<GuestGuard>` はその逆の動作を行います。`<RoleGuard role="…">` と `<PermissionGuard permission="…">` は専用の RBAC ゲートを提供します。なお、`AuthGuard` および `GuestGuard` の `redirectTo` は `window.location.href = redirectTo` によって遷移するため、SPA ルーターの遷移ではなくページ全体の再読み込みが発生する点に注意してください。

### ロールベースのコンテンツ制御 {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` はコンテキストの `roles` をチェックします。配列を扱う場合は `hasAnyRole(roles)` / `hasAllRoles(roles)` を使用します。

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

この 2 段階フローにより、必要になるまでパスワードフォームに 2FA 入力欄を表示せずに済みます。（React 経由の場合は、`useAuth().login(values)` の使用を推奨します — プロバイダーの `onLogin` を実行し、`setAuth` の呼び出しまで自動で行います。）

## WebAuthn / パスキーによるサインインフロー {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

認証方式が何であっても、`setAuth` は同じ方法で結果を保存するため、クライアント側は取得元を気にする必要はありません。

## プログラムによるトークンアクセス（上級者向け） {#programmatic-token-access-advanced}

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

リフレッシュトークンを直接更新するには `auth.setRefreshToken(token, expiresAt?)` を使用し、クライアントインスタンスを破棄する際は `auth.destroy()` を呼び出して `window` のストレージ／アクティビティリスナーやタイマーを解除してください。RPC クライアント外での直接的な `fetch` 呼び出し（ファイルアップロード、サードパーティ SDK など）にも有用で、`getAuthHeaders()` と `getRequestCredentials()` をリクエストにマージして使用します。

## カスタムリフレッシュ {#custom-refresh}

`refreshConfig` はリフレッシュリクエストの形式を制御します。単純な `POST { refreshToken }` ではない場合は、`buildBody` / `headers` / `method` を使用します。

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

## セキュリティ上の考慮事項 {#security-considerations}

- **デフォルトストレージはメモリ** — セキュアバイデフォルトです。リロードをまたいだ永続化が必要な場合にのみ `LocalTokenStorage` をオプトインし、`localStorage` 内のトークンは同一オリジン上のあらゆるスクリプトからアクセス可能である点（XSS ＝ トークン漏洩）を理解した上で使用してください。
- **HttpOnly Cookie** は XSS に対して耐性がありますが、CSRF 対策が必要です。`CookieClientTokenTransport` + `NoopTokenStorage` と `csrf` ミドルウェア（`createCsrfMiddleware`）を組み合わせて使用してください。いずれか一方のモデルを選択し、一貫して運用してください。
- **トークンをログに出力しない** — `debug` レベルであっても出力しないでください。
- **非アクティブタイムアウト** は共有／パブリックコンピューターで重要です — デフォルトは 30 分ですが、管理画面などでは短く設定してください。
- **トークンローテーションフック**（`auth.on('token-refreshed', …)`）を使用すると、セキュリティダッシュボードにセッションのローテーション状況を表示できます。

## ベストプラクティス {#best-practices}

- **アプリごとに 1 つの `AuthenticationClient` を用意し**、RPC 呼び出しが発生する前に接続してください。
- **トランスポートにアタッチします**（`new HttpClient({ url, auth })`）。これによりトークンが自動的に送信されます。401 発生時のリフレッシュには `createAuthErrorMiddleware` を追加してください。
- **実際の `expiresAt` を使用します**（結果の `context.token.expiresAt` 経由）。これにより、サイクルごとに 1 回リクエストが失敗する代わりに `autoRefresh` が事前にトリガーされます。
- 特別な理由がない限り **`crossTabSync: { enabled: true }`** を有効にしてください。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存すること。** トランスポートモデルはどちらか 1 つを選択してください。混在させるとリフレッシュやクリアのバグの原因になります。
- **`AuthManager` や `setTokens` を使おうとすること。** これらは存在しません。使用するのは `AuthenticationClient` と `setAuth` / `clearAuth` です。

## 関連項目 {#see-also}

- [netron-react の認証](./react.md#authentication) — React プロバイダーとガード
- [ミドルウェア](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie モードの認証](../../auth/index.md) — クローズドプラットフォーム向けの Cookie モデル
