---
sidebar_position: 7
id: "ja/frontend/netron/auth"
slug: "/ja/docs/frontend/netron/auth"
title: "認証クライアント"
description: "AuthenticationClient — トークンストレージ、自動リフレッシュ、タブ間同期、非アクティブタイムアウトについて解説します。"
locale: "ja"
canonicalId: "frontend/netron/auth"
canonicalSha256: "e097f5be95bfaffe"
---

# 認証クライアント {#auth-client}

:::info
フレームワーク全体の認可モデル（パーミッション文字列、ABAC、RLS ブリッジ）については、[認証と認可](../../auth/index.md)を参照してください。このページはブラウザー側の**トークンライフサイクル**に関するリファレンスです。
:::

`AuthenticationClient`（`@omnitron-dev/netron-browser` から提供）は、トークンの保存場所、リフレッシュのタイミング、タブ間でのサインイン／サインアウトの伝播、およびアイドル状態のセッションをタイムアウトさせるタイミングなど、ブラウザー側の認証状態を管理します。

トランスポートクライアント（HTTP または WebSocket）に接続することで、すべての RPC 呼び出しにトークンが付与され、401 エラー時には自動的にリフレッシュが実行されます。React アプリケーションでは通常 netron-react の [`AuthProvider`](./react.md#authentication) でラップして使用しますが、クライアント単体でも動作します。

`packages/netron-browser/src/auth/` を基に検証済みです。

## 接続設定 {#wiring}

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
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clearAuth()
```

> 実際のクラス名は `AuthenticationClient` です。`AuthManager`、`setTokens`、`clear()` は存在しません。`setAuth()` / `clearAuth()` / `logout()` および `getToken()` を使用してください。

## コンストラクターオプション {#constructor-options}

`new AuthenticationClient(options: AuthOptions)` — すべてのフィールドは省略可能です。

| オプション | デフォルト | 説明 |
| ------ | ------- | ----- |
| `storage` | `new MemoryTokenStorage()` | `TokenStorage` インスタンス（後述）。**デフォルトでセキュア**（localStorage ではなくメモリを使用）。 |
| `storageKey` | `'netron_auth_token'` | 利便性のためのオプション。`storage` を省略し `storageKey` を指定すると、`LocalTokenStorage(storageKey)` が生成されます |
| `autoRefresh` | `true` | 有効期限前にリフレッシュをスケジュールします |
| `refreshThreshold` | `5 * 60_000` | `expiresAt` の何ミリ秒前にリフレッシュするか |
| `autoAttach` | `true` | 送信リクエストにトークンを付与します |
| `refreshConfig` | — | `{ endpoint, method?, headers?, buildBody? }` |
| `logoutConfig` | — | `{ endpoint, method?, headers?, includeToken? }` |
| `inactivityConfig` | `{ timeout: 30*60_000, events: ['click','keypress','mousemove'] }` | アイドル状態の自動サインアウト設定 |
| `crossTabSync` | `{ enabled: true, syncKey: 'netron_auth_sync' }` | タブ間でのサインイン／サインアウト同期 |
| `transport` | — | トークントランスポート戦略（Bearer / Cookie / Hybrid — 後述） |

## ストレージバックエンド {#storage-backends}

`storage` には（文字列ではなく）`TokenStorage` の**インスタンス**を指定します。`@omnitron-dev/netron-browser` には 4 つの実装が含まれています。

| クラス | 永続性 | ユースケース |
| ----- | -------- | -------- |
| `MemoryTokenStorage` | なし（リロードで消去） | **デフォルト。**最高レベルのセキュリティ。リロード時に再認証が必要 |
| `LocalTokenStorage(key?)` | タブを閉じる・リロードしても維持 | 長期セッション。ほとんどのアプリ向け |
| `SessionTokenStorage(key?)` | タブを閉じると消去（タブごと） | 「ログイン状態を保持しない」設定向け |
| `NoopTokenStorage` | — | Cookie モード — ブラウザーが HttpOnly Cookie を保持し、クライアント側には何も保存しない |

```typescript
import { LocalTokenStorage, MemoryTokenStorage, NoopTokenStorage }
  from '@omnitron-dev/netron-browser';

new AuthenticationClient({ storage: new LocalTokenStorage('myapp:token') });
```

`TokenStorage` インターフェースは `getToken() / setToken() / removeToken() / hasToken()` に加え、汎用の `getValue() / setValue() / removeValue()` を備えています（クライアントはトークンとあわせてシリアライズされたコンテキストも永続化します）。

### トークントランスポート（Bearer / Cookie / Hybrid） {#token-transports-bearer--cookie--hybrid}

トークンをサーバーへ送信する方法は、差し替え可能な `IClientTokenTransport`（T#176）として実装されています。`transport` オプションとしていずれかを渡します。

| トランスポート | 送信内容 | 用途 |
| --------- | ----- | --- |
| `BearerClientTokenTransport` | `Authorization: Bearer <token>` ヘッダー（WS では `+ ?token=`） | デフォルトの Bearer トークンモデル |
| `CookieClientTokenTransport` | 送信なし — ブラウザーが HttpOnly Cookie を送信するよう `credentials: 'include'` を設定 | Cookie モード認証（`NoopTokenStorage` と併用） |
| `HybridClientTokenTransport` | 両方 — Cookie 認証情報と Bearer ヘッダー | 移行期間／デュアルモード |

```typescript
import { AuthenticationClient, NoopTokenStorage } from '@omnitron-dev/netron-browser';
import { CookieClientTokenTransport } from '@omnitron-dev/netron-browser';

// HttpOnly-cookie auth: no client-side token, browser sends the cookie.
const auth = new AuthenticationClient({
  storage:   new NoopTokenStorage(),
  transport: new CookieClientTokenTransport(),
});
```

## トークンと認証結果の型 {#token--result-shapes}

認証完了後、サーバーの authenticate タスクが返す `AuthResult` オブジェクトをクライアントに渡します。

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

`setAuth(result)` は `metadata.accessToken` からアクセストークンを、`metadata.refreshToken` からリフレッシュトークンを読み取り、事前リフレッシュのために `context.token.expiresAt` を使用します。完全な結果オブジェクトではなく単体のトークンのみを設定する場合は `setToken(token, context?)` を使用してください。`setToken` を呼び出すと既存のリフレッシュトークンは破棄され、ユーザーまたは不透明トークン（opaque token）が変更された際に `sessionId` がローテーションされます。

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

プロアクティブなリフレッシュ（`autoRefresh` + `refreshThreshold`）は時刻のずれや低速ネットワークをカバーし、リアクティブな `auth-error-handler` ミドルウェアはリクエスト中に発生したリフレッシュの必要性をカバーします。

### 同時リクエストの重複排除とセッション分離 {#concurrent-request-deduplication}

`refreshToken()` は、**同じリフレッシュトークン**を共有する場合にのみ同時呼び出しを 1 つにまとめます。リフレッシュの実行中にログアウト、セッションの置き換え（`setAuth` / `clearAuth`）、またはトークンの変更が発生した場合、`AuthenticationClient` は古い `fetch` を中断し、古いリフレッシュの呼び出し元を `{ success: false, error: 'Token refresh superseded' }` で解決します。

各セッションの遷移により `auth.getSessionRevision()` がインクリメントされます（同一ユーザーの通常のリフレッシュではリビジョンは維持されます）。`HttpClient`、`WebSocketClient`、および `createAuthErrorMiddleware` はリクエストのディスパッチ前に `auth:revision` をキャプチャします。送信前にセッションが変更された場合、呼び出しは `AbortError`（`'Session changed'`）で中断され、以前のセッションからの古い `401` によって新しいセッションがクリアされたり、新しいセッションへリトライされたりすることはありません。

### 認証スコープの変更監視（`watchAuthScope`） {#watching-auth-scope-changes}

日常的な同一スコープのトークンリフレッシュでは状態をリセットせず、実効的なアイデンティティや付与スコープが変更されたときにのみアプリケーションやキャッシュの状態をクリアするには、`watchAuthScope(auth, onChange)`（`@omnitron-dev/netron-browser` からエクスポート）を使用します。

```typescript
import { AuthenticationClient, watchAuthScope } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient();
const stopWatching = watchAuthScope(auth, () => {
  // Runs when sessionId, userId, roles, permissions, scopes, token
  // type/issuer/audience change, or when tokens are opaque / carry metadata
});
```

`watchAuthScope` は `'authenticated'`、`'unauthenticated'`、および `'cross-tab-sync'` を購読し、`[sessionId, userId, roles, permissions, scopes, token.type, token.issuer, token.audience]` を比較します。不透明トークン（`sessionId` または `userId` が欠落している場合）や空でない `context.metadata` に対しては保守的にトリガーされます。`NetronReactClient` と `MultiBackendClient` は `watchAuthScope` を自動的に接続します。

## タブ間同期 {#cross-tab-sync}

`crossTabSync: { enabled: true }` を設定すると、あるタブでのサインイン／サインアウトがストレージの `storage` イベントを通じて他のタブに伝播します（クライアントは `crossTabSync.syncKey` にレコードを書き込みます）。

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

（実行時には `enableCrossTabSync()` / `disableCrossTabSync()` で切り替えられます。）タブ間同期イベントを受信すると、受信側のタブはストレージから状態を復元する前にローカル状態を未認証へリセットし、非アクティブタイマーもリセットします。タブ間の認証同期には `storage` イベントが使用されており、別途提供されているマルチタブ WebSocket リーダー選出機能とは無関係です。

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

タイムアウトが満了すると、クライアントは `'inactivity'` イベントを発行し、（指定されていれば）`onInactivity` を呼び出した後、`clearAuth()` を実行します。アプリ側で反応するにはイベントを購読します。

```typescript
auth.on('inactivity', () => navigate('/sign-in?reason=timeout'));
```

## イベント購読 {#event-subscriptions}

`on(event, handler)` で購読し、`off(event, handler)` で購読を解除します。イベントの種類は以下の 6 つです。

```typescript
auth.on('authenticated',   ({ context })      => { /* signed in */ });
auth.on('unauthenticated', ()                 => { /* signed out / cleared */ });
auth.on('token-refreshed', ({ context })      => { /* token rotated */ });
auth.on('error',           ({ error, context })=> { /* refresh/logout failed */ });
auth.on('inactivity',      ({ lastActivity }) => { /* idle timeout */ });
auth.on('cross-tab-sync',  ({ type })         => { /* another tab changed auth */ });
```

## React 連携 {#react-integration}

netron-react の `AuthProvider` は認証ライフサイクルをラップし、`useAuth()` を公開します。サインインはプロバイダーの `onLogin` ハンドラー経由で実行され、コンポーネントからは `login` / `logout` を呼び出します（プロバイダー API の詳細は [netron-react 認証セクション](./react.md#authentication)を参照してください）。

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

`<AuthGuard>` は認証済みの場合に子要素をレンダリングし、未認証の場合は `fallback` を表示します（`redirectTo` の指定も可能です）。`<GuestGuard>` はその逆の動作をします。`<RoleGuard role="…">` / `<PermissionGuard permission="…">` は RBAC に基づいてアクセスを制御します。

### ロール制御されたコンテンツ {#role-gated-content}

```tsx
import { useAuth } from '@omnitron-dev/netron-react/auth';

function AdminPanel() {
  const { hasRole } = useAuth();
  if (!hasRole('admin')) return null;
  return <DestructiveOperations />;
}
```

`hasRole(role)` はコンテキストの `roles` をチェックします。配列での判定には `hasAnyRole(roles)` / `hasAllRoles(roles)` を使用します。

## 2FA を使用したサインインフロー {#sign-in-flow-with-2fa}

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

2 段階フローにより、必要になるまでパスワードフォームから 2FA 入力欄を切り離しておくことができます。（React 経由の場合は `useAuth().login(values)` の使用を推奨します — プロバイダーの `onLogin` を実行し、`setAuth` を自動的に呼び出します。）

## WebAuthn / パスキーを使用したサインインフロー {#sign-in-flow-with-webauthn--passkey}

```typescript
const challenge  = await client.invoke('auth', 'getWebAuthnChallenge', [{ email }]);
const credential = await navigator.credentials.get({ publicKey: challenge });
const result     = await client.invoke('auth', 'verifyWebAuthn', [{ credential }]);
auth.setAuth(result);
```

クライアントは認証手段の種類を問いません — どの方法であっても、`setAuth` は同じように結果を保存します。

## プログラムによるトークンアクセス（高度な使い方） {#programmatic-token-access-advanced}

```typescript
const token    = auth.getToken();              // string | undefined (synchronous)
const isAuth   = auth.isAuthenticated();
const revision = auth.getSessionRevision();    // monotonic session counter (stable across same-user refresh)
const context  = auth.getContext();            // AuthContext | undefined (userId, roles, …)
const session  = auth.getSessionMetadata();    // { sessionId, loginTime, … } | undefined
const headers  = auth.getAuthHeaders();        // e.g. { Authorization: 'Bearer …' }
```

RPC クライアント外で直接 `fetch` を呼び出す場合（ファイルアップロード、サードパーティ SDK など）に便利です — `getAuthHeaders()` の結果をリクエストにマージして使用してください。

## カスタムリフレッシュ {#custom-refresh}

`refreshConfig` はリフレッシュリクエストの形式をカスタマイズします — リフレッシュが単純な `POST { refreshToken }` ではない場合は `buildBody` / `headers` / `method` を使用してください。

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

- **デフォルトストレージはメモリ** — デフォルトでセキュアな設計です。リロードをまたぐ永続化が必要な場合にのみ `LocalTokenStorage` を選択し、localStorage のトークンは同一オリジン上のあらゆるスクリプトからアクセス可能である点（XSS = トークン漏洩）を理解した上で使用してください。
- **HttpOnly Cookie** は XSS に対して耐性がありますが、CSRF 保護が必要です — `CookieClientTokenTransport` + `NoopTokenStorage` および `csrf` ミドルウェア（`createCsrfMiddleware`）を組み合わせて使用してください。どちらか 1 つのモデルを選び、統一してください。
- **トークンをログに出力しないでください。** `debug` レベルであっても出力してはいけません。
- **非アクティブタイムアウト**は共有端末や公共のコンピューターで重要です — デフォルトは 30 分ですが、管理画面などでは短めに設定してください。
- **トークンローテーションフック**（`auth.on('token-refreshed', …)`）を使用すると、セキュリティダッシュボードにセッションのローテーション状況を可視化できます。

## ベストプラクティス {#best-practices}

- **アプリにつき 1 つの `AuthenticationClient`** を用意し、RPC 呼び出しが実行される前に接続してください。
- **トランスポートに接続する**（`new HttpClient({ url, auth })`）ことでトークンが自動的に送信されるようにし、401 時のリフレッシュのために `createAuthErrorMiddleware` を追加してください。
- **実際の `expiresAt` を使用する**（認証結果の `context.token.expiresAt` 経由）ことで、サイクルごとに 1 回リクエストが失敗するのを待つのではなく、`autoRefresh` が事前に動作するようにしてください。
- 特別な理由がない限り、**`crossTabSync: { enabled: true }`** を有効にしてください。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存する。** トランスポートモデルは 1 つに絞ってください。混在させるとリフレッシュやクリア処理のバグの原因になります。
- **`AuthManager` / `setTokens` を探して使おうとする。** それらは存在しません — `AuthenticationClient` と `setAuth` / `clearAuth` を使用してください。

## 関連項目 {#see-also}

- [netron-react 認証](./react.md#authentication) — React プロバイダーとガード
- [ミドルウェア](./middleware.md) — `createAuthMiddleware`、`createAuthErrorMiddleware`、`createCsrfMiddleware`
- [Cookie モード認証](../../auth/index.md) — クローズドプラットフォーム向けの Cookie モデル
