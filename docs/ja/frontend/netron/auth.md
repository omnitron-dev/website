---
sidebar_position: 7
id: "ja/frontend/netron/auth"
slug: "/ja/docs/frontend/netron/auth"
title: "認証クライアント"
description: "AuthenticationClient — トークン保存、自動リフレッシュ、タブ間同期、非アクティブタイムアウト。"
locale: "ja"
canonicalId: "frontend/netron/auth"
canonicalSha256: "fe1837192dab7ab0"
---

# 認証クライアント {#auth-client}

:::info
フレームワーク全体の認可モデル（パーミッション文字列、ABAC、RLS ブリッジ）については、[認証と認可](../../auth/index.md)からご覧ください。
このページは、ブラウザー側の**トークンライフサイクル**のリファレンスです。
:::

`AuthenticationClient`（`@omnitron-dev/netron-browser` 提供）は、トークンの保存場所、リフレッシュのタイミング、タブ間でのサインイン／サインアウトの伝播、アイドルセッションのタイムアウトなど、ブラウザー側の認証状態を管理します。

これをトランスポートクライアント（HTTP または WebSocket）にアタッチすることで、すべての RPC 呼び出しにトークンが付与され、401 応答時にはリフレッシュが自動的に実行されます。React アプリでは通常、netron-react の [`AuthProvider`](./react.md#authentication) でラップして使用しますが、クライアント単体でも動作します。

`packages/netron-browser/src/auth/` に対して検証済みです。

## 接続と構成 {#wiring}

`AuthenticationClient` をトランスポートクライアントに渡します。クライアントはすべてのリクエストにトークンを付与し、組み込みの `auth-error-handler` ミドルウェアが 401 応答時にリフレッシュとリトライを行います：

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

> `AuthenticationClient` が実際のクラス名です。`AuthManager`、`setTokens`、`clear()` は存在しません。`setAuth()` / `clearAuth()` / `logout()` および `getToken()` を使用してください。

## コンストラクターオプション {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — すべてのフィールドは任意です：

| オプション | デフォルト | 備考 |
| ---------- | ---------- | ---- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` インスタンス（後述）。**デフォルトで安全（Secure-by-default）** — localStorage ではなくメモリを使用します。 |
| `storageKey` | `'netron_auth_token'` | 利便性のためのオプション：`storage` を省略して `storageKey` を指定すると、`LocalTokenStorage(storageKey)` が作成されます |
| `autoRefresh` | `true` | 有効期限前にリフレッシュをスケジュールします |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` の何ミリ秒前にリフレッシュするか |
| `autoAttach` | `true` | 送信リクエストにトークンを自動的に付与します |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | アイドル状態の自動サインアウト |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | タブ間でサインイン／サインアウトを同期します |
| `transport` | — | トークントランスポート戦略（Bearer / Cookie / Hybrid — 後述） |

## ストレージバックエンド {#storage-backends}

`storage` は（文字列ではなく）`TokenStorage` **インスタンス**を受け取ります。`@omnitron-dev/netron-browser` には 4 つの実装が同梱されています：

| クラス | 保持範囲 | ユースケース |
| ------ | -------- | ------------ |
| `MemoryTokenStorage` | なし（リロードで消去） | **デフォルト。** 最高のセキュリティ。リロード時に再認証が必要です |
| `LocalTokenStorage(key?)` | タブを閉じる + リロード | 長期間のセッション。ほとんどのアプリ向け |
| `SessionTokenStorage(key?)` | タブを閉じる（タブ単位） | 「ログイン状態を保持しない」場合 |
| `NoopTokenStorage` | — | Cookie モード — ブラウザーが HttpOnly Cookie を保持し、クライアント側には何も保存しません |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` インターフェースは、`getToken() / setToken() / removeToken() / hasToken()` に加えて、汎用的な `getValue() / setValue() / removeValue()` で構成されます（クライアントはトークンと併せてシリアライズされたコンテキストを永続化します）。`LocalTokenStorage` と `SessionTokenStorage` はベストエフォートで動作し、ストレージへの書き込み失敗（プライベートブラウジング制限やクォータ超過など）は例外をスローせずにサイレントに無視されます。

### トークントランスポート（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

トークンをサーバーへ送信する方法は、差し替え可能な `IClientTokenTransport`（T#176）で制御します。いずれかを `transport` として渡してください：

| トランスポート | 送信内容 | オプション／用途 |
| -------------- | -------- | ---------------- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` ヘッダー（WS では `+ ?token=`） | デフォルトの Bearer トークンモデル。`{ headerName?, tokenPrefix?, wsQueryParam? }` を受け付けます |
| `CookieClientTokenTransport` | なし — `credentials: 'include'` を設定し、ブラウザーが HttpOnly Cookie を送信するようにします | Cookie モード認証（`NoopTokenStorage` と併用）。`{ credentials? }` を受け付けます |
| `HybridClientTokenTransport` | 両方 — Cookie 認証情報 + Bearer ヘッダー | 移行期間／デュアルモード用。`{ bearer?, cookie? }` を受け付けます |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

:::warning{title="Cookie モードにおけるリフレッシュとログアウトの注意点"}
`v0.4.48` では、`AuthenticationClient` に組み込まれている `refreshConfig` および `logoutConfig` の `fetch()` 呼び出しは、`transport` の `credentials: 'include'` を転送**しません**。また、クライアントが `refreshToken` を保持していない場合（`NoopTokenStorage` を使用している場合は常に該当します）、`refreshToken()` は即座に `{ success: false, error: 'No refresh token available' }` を返します。HttpOnly Cookie モードでは、明示的な `fetch(..., { credentials: 'include' })` または RPC 呼び出しを通じてリフレッシュとログアウトを実行し、その後に `auth.setAuth(result)` / `auth.clearAuth()` を呼び出してください。
:::

## トークンと結果の形式 {#token--result-shapes}

認証後、クライアントに `AuthResult`（サーバーの認証タスクが返す形式）を渡します：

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

`setAuth(result)` は `!result.success || !result.context` の場合は何もしないサイレント no-op になります。それ以外の場合は、`metadata.accessToken`（フォールバックとして `metadata.token`、さらに `context.metadata.token`）からアクセストークンを解決し、`metadata.refreshToken` を読み取り、プロアクティブなリフレッシュのために `context.token.expiresAt` を使用します。完全な結果オブジェクトではなく単体のトークンを扱う場合は `setToken(token, context?)` を使用してください。空文字列を渡すと `clearAuth()` が呼び出され、同一ユーザーによる更新では既存の `refreshToken` と `sessionId` が保持され、ユーザーの変更または不透明（opaque）トークンの場合は以前の `refreshToken` が破棄されて `sessionId` がローテーションされます。

## 自動リフレッシュのフロー {#auto-refresh-flow}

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

プロアクティブなリフレッシュ（`autoRefresh` + `refreshThreshold`）は時刻のずれ（クロックスキュー）や低速なネットワークをカバーし、リアクティブな `auth-error-handler` ミドルウェアはリクエストの途中で期限切れとなった場合のリフレッシュをカバーします。

### 同時リクエストの重複排除とセッション分離 {#concurrent-request-deduplication}

`refreshToken()` が同時呼び出しを統合（coalesce）するのは、それらが**同じリフレッシュトークン**を共有している場合のみです。リフレッシュの実行中にログアウト、セッションの置き換え（`setAuth` / `clearAuth`）、またはトークンの変更が発生した場合、`AuthenticationClient` は置き換えられた `fetch` を中断（abort）し、古いリフレッシュの呼び出し元に `{ success: false, error: 'Token refresh superseded' }` を返して解決します。

各セッション遷移によって `auth.getSessionRevision()` がインクリメントされます（通常の同一ユーザーのリフレッシュではリビジョンは変わりません）。`HttpClient`、`WebSocketClient`、および `createAuthErrorMiddleware` はリクエストのディスパッチ前に `auth:revision` をキャプチャします。送信前にセッションが変更された場合、呼び出しは `AbortError`（`'Session changed'`）で中断され、以前のセッションからの古い `401` が新しいセッションをクリアしたりリトライしたりすることはありません。

### 認証スコープの変更監視（`watchAuthScope`） {#watching-auth-scope-changes}

通常の同一スコープでのトークンリフレッシュではリセットせず、実効的なアイデンティティや付与スコープが変化したときにのみアプリケーションやキャッシュの状態をクリアするには、`watchAuthScope(auth, onChange)`（`@omnitron-dev/netron-browser` からエクスポート）を使用します：

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` は `'authenticated'`、`'unauthenticated'`、および `'cross-tab-sync'` を購読し、`[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]` を比較します。また、不透明（opaque）トークン（`sessionId` または `userId` が欠落している場合）や空でない `context.metadata` に対しては保守的にトリガーします。`NetronReactClient` と `MultiBackendClient` は `watchAuthScope` を自動的に組み込みます。

## タブ間同期 {#cross-tab-sync}

`crossTabSync: { enabled: true }` を指定すると、あるタブでのサインイン／サインアウトがストレージの `storage` イベントを介して他のタブに伝播します（クライアントは `crossTabSync.syncKey` にレコードを書き込みます）：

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

（実行時には `enableCrossTabSync()` / `disableCrossTabSync()` で切り替えられます。）タブ間同期イベントを受信すると、受信側のタブはストレージから状態を復元する前にローカル状態を未認証にリセットし、非アクティブタイマーもリセットします。タブ間認証同期は `storage` イベントを使用しており、別途提供されているマルチタブ WebSocket リーダー選出機能とは無関係です。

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

タイムアウトが経過すると、クライアントは `'inactivity'` を発行し、（指定されていれば）`onInactivity` を呼び出した後、`clearAuth()` を実行します。アプリ側で反応するには次のように購読します：

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## イベント購読 {#event-subscriptions}

`on(event, handler)` で購読し、`off(event, handler)` で購読を解除します。6 種類のイベントがあります：

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 連携 {#react-integration}

netron-react の `AuthProvider` は認証ライフサイクルをラップし、`useAuth()` を公開します。サインインはプロバイダーの `onLogin` ハンドラーを通じて実行され、コンポーネントからは `login` / `logout` を呼び出します（プロバイダー API の詳細は [netron-react の認証セクション](./react.md#authentication) をご覧ください）：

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

`useAuth()` は `{ isAuthenticated, isLoading, user, token, error, login, logout, refresh, getAuthHeaders, hasRole, hasPermission, hasAnyRole, hasAllRoles }` を返します。

`NetronReactClient` と認証を共有する場合や、`CookieClientTokenTransport`、`HybridClientTokenTransport`、`inactivityConfig`、`crossTabSync` を設定する場合は、`AuthProvider` の `client` プロパティに既存の `AuthenticationClient` を渡してください（`AuthConfig` が転送するのは `storage: 'local' | 'session' | 'memory'`、`autoRefresh`、`refreshThreshold`、`refreshEndpoint`、`logoutEndpoint` のみです）。`AuthProvider` は `onAuthenticated`、`onLogout`、`onError` の各コールバックも受け付けます。`@omnitron-dev/netron-react/auth` からは、関連エクスポートとして `useAuthRequired`、`useUser`、`useIsAuthenticated`、`<Show>`、`<Hide>` も提供されています。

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

`<AuthGuard>` は認証済みの場合は子要素をレンダリングし、そうでない場合は `fallback` または `loading` 状態を表示します。さらに組み込みの RBAC／カスタムプロパティ（`roles`、`allRoles`、`permissions`、`allPermissions`、`authorize`）も受け付けます。`<GuestGuard>` はその逆の動作をします。`<RoleGuard role="…">` と `<PermissionGuard permission="…">` は専用の RBAC ゲートを提供します。なお、`AuthGuard` と `GuestGuard` の `redirectTo` は `window.location.href = redirectTo` によって遷移するため、SPA ルーターのナビゲーションではなくページ全体のリロードが発生する点にご注意ください。

### ロール制御コンテンツ {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` はコンテキストの `roles` をチェックし、`hasAnyRole(roles)` / `hasAllRoles(roles)` は配列を指定するケースに対応します。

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

この 2 ステップのフローにより、必要になるまで 2FA 入力欄をパスワードフォームから分離しておくことができます。（React を経由する場合は、プロバイダーの `onLogin` を実行して `setAuth` を呼び出してくれる `useAuth().login(values)` の使用を推奨します。）

## WebAuthn / パスキーによるサインインフロー {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

クライアントは認証手段の種類を意識しません。どの方式であっても、`setAuth` は同じ方法で結果を保存します。

## プログラムからのトークンアクセス（上級者向け） {#programmatic-token-access-advanced}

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

リフレッシュトークンを直接更新するには `auth.setRefreshToken(token, expiresAt?)` を使用し、クライアントインスタンスを破棄する際は `window` のストレージ／アクティビティリスナーとタイマーを解除するために `auth.destroy()` を呼び出してください。RPC クライアント外での直接的な `fetch` 呼び出し（ファイルアップロードやサードパーティ SDK など）に便利で、リクエストに `getAuthHeaders()` と `getRequestCredentials()` をマージして使用します。

## カスタムリフレッシュ {#custom-refresh}

`refreshConfig` はリフレッシュリクエストの形式を設定します。リフレッシュが単純な `POST { refreshToken }` ではない場合は、`buildBody` / `headers` / `method` を使用してください：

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

- **デフォルトのストレージはメモリ** — デフォルトで安全な設計（secure-by-default）です。リロードをまたいだ永続化が必要な場合にのみ `LocalTokenStorage` をオプトインし、localStorage 内のトークンは同一オリジン上のあらゆるスクリプトからアクセス可能である（XSS = トークン漏洩）ことを理解した上で使用してください。
- **HttpOnly Cookie** は XSS に対して耐性がありますが、CSRF 対策が必要です。`CookieClientTokenTransport` + `NoopTokenStorage` および `csrf` ミドルウェア（`createCsrfMiddleware`）を組み合わせて使用してください。どちらか一方のモデルを選び、一貫して運用してください。
- **トークンをログに出力しないでください。** `debug` レベルであっても同様です。
- **非アクティブタイムアウト**は共有端末や公共のコンピューターにおいて重要です。デフォルトは 30 分ですが、管理画面などでは短く設定してください。
- **トークンローテーションフック**（`auth.on('token-refreshed', …)`）を利用すると、セキュリティダッシュボードにセッションのローテーション状況を可視化できます。

## ベストプラクティス {#best-practices}

- **アプリにつき 1 つの `AuthenticationClient` を使用し**、RPC 呼び出しが実行される前に組み込んでおきます。
- **トランスポートにアタッチして**（`new HttpClient({ url, auth })`）トークンが自動的に送受信されるようにし、401 発生時のリフレッシュ用に `createAuthErrorMiddleware` を追加します。
- **実際の `expiresAt` を使用し**（結果の `context.token.expiresAt` 経由）、サイクルごとに 1 回リクエストが失敗するのではなく `autoRefresh` が事前にトリガーされるようにします。
- 特別な理由がない限り、**`crossTabSync: { enabled: true }`** を設定します。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存すること。** トランスポートモデルを 1 つ選択してください。混在させるとリフレッシュやクリアのバグの原因になります。
- **`AuthManager` / `setTokens` を探すこと。** これらは存在しません。正しくは `AuthenticationClient` と `setAuth` / `clearAuth` です。

## 関連項目 {#see-also}

- [netron-react 認証](./react.md#authentication) — React プロバイダーとガード
- [ミドルウェア](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie モード認証](../../auth/index.md) — クローズドプラットフォーム向けの Cookie モデル
