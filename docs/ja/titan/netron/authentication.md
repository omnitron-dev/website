---
sidebar_position: 4
id: "ja/titan/netron/authentication"
slug: "/ja/docs/titan/netron/authentication"
title: "認証"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies、および AuthConfig。"
locale: "ja"
canonicalId: "titan/netron/authentication"
canonicalSha256: "fc3e0c30af8d6401"
---

# 認証 {#authentication}

:::info
このページは、`AuthConfig`、PolicyEngine、および `BuiltInPolicies` ライブラリに関する Netron レイヤーのリファレンスです。エンドツーエンドの認可機能（パーミッション構文、ユーザーごとのオーバーライド、RLS ブリッジ、監査）については、[認証と認可](../../auth/index.md)からご覧ください。以下の `@Auth({policies})` 形式にコンパイルされる高レベルのファサードデコレーターについては、[権限 → スコープ](../../auth/permissions.md#scopes)を参照してください。
:::

Netron は**認証**（呼び出し元は誰か？）と**認可**（この呼び出し元はこの操作を許可されているか？）を分離します。2 つのマネージャー、1 つの共有ポリシーエンジン、そして合成可能なポリシーで構成されます。

インポートパス：

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## 2 つのマネージャー {#the-two-managers}

| マネージャー             | 役割                                                       |
| ------------------------ | ---------------------------------------------------------- |
| `AuthenticationManager`  | 資格情報を検証し、認証コンテキストを生成します             |
| `AuthorizationManager`   | 認証コンテキストに対してポリシーを評価します               |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

アプリケーションの起動時に、認証マネージャーと認可マネージャーを `netron.configureAuth` に渡します。[セッションチュートリアル](../../tutorial/03-auth.md#wire-the-module)では、共有セッションプリセットを PostgreSQL に接続し、HTTP リスナーの起動前に両方のマネージャーをアタッチします。

## トランスポート横断での単一の呼び出し判定 {#one-invocation-decision-across-transports}

HTTP と永続的な Netron トランスポートは、同じ認可判定ロジックを使用します。登録済みサービスの ACL、次に宣言されたメソッド要件、最後にオプションの `authDefaultDeny` の順に評価されます。認証マネージャーまたは認可マネージャーが欠落していても、明示的に保護されたメソッドが無効になることはありません。必要な ID プロバイダーとポリシープロバイダーを設定してください。十分な権限のないリクエストは、メソッドが実行される前に拒否されます。

`authDefaultDeny: true` が設定されている場合、公開メソッドには ACL または明示的な認可宣言が必要です。単なる `@Public()` は公開（露出）を意味するものであり、許可ではありません。意図的な匿名アクセスは明示的に宣言してください。サービスインスタンスが利用できない場合や認可メタデータが欠落している場合は、チェックをバイパスするのではなくサービス利用不可エラーを返します。HTTP パイプラインでは、失敗したチェックが通常の診断パスを通るように、設定時にピアロガーを必要とします。

サービスの選択は認可の前に行われます。バッチ HTTP 呼び出しを含め、ACL およびポリシー評価には公開されている正確なサービス ID が使用されます。あるバージョンを選択した際に、別のバージョンの権限が評価されることは決してありません。

## ゲートウェイを介した転送 {#forwarding-through-a-gateway}

別の Netron エンドポイントでリモートの `Interface` を公開すると、委任境界が作成されます。そのゲートウェイで、転送されるサービスまたはメソッドに対して `AuthorizationManager` ACL を登録してください。Netron は転送前に実際の受信呼び出し元をその ACL と照合してチェックします。ゲートウェイのアップストリーム資格情報がクライアントにアクセス権を付与することはありません。ACL が欠落している場合、匿名リクエストや HTTP 認証の免除対象を含め、リクエストは拒否されます。ACL の失効は、既存の接続における後続の呼び出しおよびプロパティ操作にも適用されます。

アップストリームサービス側でも独自のガードが引き続き適用されます。定義が保持するのはトランスポート制限のみであり、実行可能な認可ポリシーではないため、ゲートウェイは独自の委任ポリシーを宣言する必要があります。インターフェースを介した信頼できるローカル呼び出しでは、インプロセス契約が維持されます。狭い範囲のメソッド許可と明示的なサービスバージョンを使用することを推奨します。

## 認証コンテキスト {#auth-context}

認証されたすべての呼び出しには、次の内容を含む認証コンテキストが付随します。

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

`AuthConfig` ポリシーはこれに対して照合を行います。（`userId`、`roles`、および `permissions` は必須です。`scopes`、`claims`、`token`、および `metadata` はオプションです。）

## `@Auth(config)` — メソッドの設定 {#authconfig--configuring-a-method}

`AuthConfig`（`@omnitron-dev/titan/decorators` からインポート）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.46
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.46
}
```

使用例：

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

同じ設定は `@Public` を通じてインラインでも指定できます：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

プロジェクトごとにいずれか一方のスタイルを選択してください。

## `BuiltInPolicies` — 再利用可能なポリシー定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 名前空間は、ポリシーエンジンに登録できるポリシー定義を生成します：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.46: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` 内で名前によって参照します：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

ポリシー名はヘルパーに示されている規約（`role:admin`、`role:any:admin,support` など）に従います — 登録時にヘルパーのロジックに基づいて名前が設定されます。

## カスタムポリシー {#custom-policies}

ポリシーは `PolicyDefinition` です：

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

`evaluate` に渡されるコンテキストは `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）です。`context.args` は**存在せず**（`context.method?.args` を使用してください）、コンテキスト上に DI フックも**ない**点に注意してください。ポリシーが必要とする依存関係はクロージャでキャプチャしてください。任意の `@Public()` サービスメソッド内では、`@omnitron-dev/titan/netron` の `getCurrentInvocationContext()` を使用して、現在の呼び出しの検証済み認証およびリクエストメタデータを読み取ることができます。

## 監査ログ、セッション、オリジン検証、および WebSocket 認証 {#audit-sessions-origin-and-ws-auth}

ポリシーエンジン以外にも、`@omnitron-dev/titan/netron/auth` および `@omnitron-dev/titan/netron/transport/websocket` は関連するセキュリティビルディングブロックをエクスポートしています：

| エクスポート | エントリーポイント | 役割 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | ファイルまたはインメモリシンクを備えた構造化認証/RPC 監査ログ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | サーバー側のセッション追跡および失効チェック |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Cookie 認証されたブラウザリクエストに対する厳密な `Origin` 検証 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | HTTP-only Cookie または `Authorization: Bearer` トークンのいずれかを受理 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | アップグレードハンドシェイクの認証および呼び出しごとの WS 資格情報の再検証 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 信頼できるローカルトランスポート（例：`0600` の Unix ソケット）に固定のアンビエント `AuthContext` をバインド |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS ガードデコレーターおよび認証から RLS コンテキストへのマッパー |

## サービスレベルの ACL とメソッドレベルの `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` は `v0.4.46` ではメソッドレベル専用です"}
`@Service` クラス宣言に `@Auth(...)` を配置**しないでください**。`@Auth` はメソッドデコレーターとして型定義されており、Netron の認可エンジンはメソッドレベルの `METHOD_AUTH` メタデータのみを検査します（クラスレベルの `@Auth` や `AuthConfig.inherit` / `override` を読み取ることはありません）。
:::

個別のメソッドをオーバーライドしつつ、サービスのすべてのメソッドにデフォルトポリシーを強制するには、`AuthorizationManager` にサービス ACL を登録し（サービスのデフォルトを置き換えるにはメソッド ACL に `__override: true` を使用）、`netron.configureAuth(...)` で `authDefaultDeny: true` を有効にします。あるいは、スタンドアロンの ACL チェックの場合は `new AuthorizationManager(logger, { authDefaultDeny: true })` に `{ authDefaultDeny: true }` を直接渡します（スーパー管理者バイパスの前に一致する ACL が必要であり、スタンドアロンの `AuthorizationManager` はメソッドデコレーターを検査しません）：

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## リッスン開始前の HTTP 権限設定の組み込み {#install-http-authority-before-listening}

HTTP トランスポートを開始する前に、ネイティブ認証と Cookie セキュリティを設定してください。`afterStart` フックからトランスポートのプライベートなミドルウェアパイプラインに干渉しないでください。その時点ではすでにソケットがリクエストを受け付けられる状態になっています。

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

HTTP サーバーは、単一呼び出しとバッチ呼び出しの両方に対して、`listen` の前のピアバインディング中にこれらのゲートを組み込みます。トランスポート起動後に HTTP セキュリティを設定しようとすると拒否されます。初回ログインを二重送信 CSRF から免除しても、Origin ゲートからは免除されません。

`httpSecurity.authenticateEndpoint` は組み込みの `/netron/authenticate` エンドポイントを制御します。既存クライアントとの互換性のため、デフォルトは `'enabled'` です。独自のネイティブサインインサービスを持つアプリケーションでは `'disabled'` に設定してください。その場合、組み込みルートは資格情報プロバイダーを実行したり認証コンテキストを返したりせずに 404 を返します。有効な場合、Cookie が送信されないときでも設定された Origin ポリシーを強制します。RPC CSRF 免除リストによって、このエンドポイントが Origin 検証から免除されることはありません。

Node HTTP トランスポートは、`maxRequestSize` を超える宣言済みまたはストリーミングされたリクエストボディを、サービスを呼び出す前に HTTP 413 で拒否します。この拒否処理が Node のリクエストコールバックから漏れ出したり、サーバーを終了させたりしてはなりません。また、接続がすでに閉じられた後にレスポンスの準備が整った場合を含め、クライアントの切断によって保留中のレスポンスストリームもキャンセルされます。

資格情報ベリファイアは、データベースに対して不透明（opaque）なセッションを解決できます。JWT は必須ではありません。`AuthenticationManager` はデフォルトで検証済みトークンをキャッシュし（TTL `60_000` ms、`10_000` エントリ）、同一のプリンシパルを共有する 2 つのトークンまたはデバイスが `contextTokens` 内で独立した状態を保てるよう承認ごとに `AuthContext` をシャローコピーし（`bindToken`）、メソッドスコープのサービストークンのためにサーバー側で解決された `{ transport, serviceName, methodName }` を `validateToken(token, target)` に渡します。また、キャッシュ無効化が実行中のチェックと競合した場合は `AuthenticationUnavailableError`（HTTP `503`）を返します。ソース側でセッションを失効させた後は、稼働中の**すべての**インスタンス上でローカルキャッシュを無効化してください（無効化の前にソースの変更をコミットしたうえで `netron.revokeToken` / `netron.revokeUserSessions` を呼び出します）。あるいは、インスタンス間の無効化なしで次の HTTP またはライブ WebSocket 呼び出しから即座に失効を有効にする必要がある場合は、認証トークンキャッシュを無効にしてください。機密性の高い状態遷移では、資格情報を変更する同じトランザクション内でセッションの所有権を再確認する必要があります。

`issueTokens` と `clearTokens` は、ネイティブリクエストスコープを通じて Cookie を発行します。クライアントからトークン発行メタデータや `authContext` を決して受け入れないでください。HTTP トランスポートは検証済みの資格情報から権限を再構築します。`withAuthRLSContext` を使用するサービスは `getCurrentRLSAuthContext()` を通じて現在のサーバースコープを読み取ることができます。匿名の呼び出しは、外側のアクターを継承するのではなく、独自の空のスコープを受け取る必要があります。

## 検証失敗とサービス障害の違い {#verification-failure-versus-service-failure}

拒否された資格情報と利用不能な資格情報ベリファイアは異なる意味を持ちます。ベリファイアが正常にチェックを実行したうえで拒否したトークンに対しては、通常の無効な資格情報の結果を返してください。データベース、ID プロバイダー、または同等の検証インフラストラクチャの障害に対しては、`AuthenticationUnavailableError` をスローしてください。ネイティブ認証のタイムアウトでも同じ利用不可の結果が使用されます。

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

利用不能なベリファイアは、安定したエラーコード `authentication_unavailable` を伴う HTTP 503 を返します。匿名ハンドラーを実行したり Cookie をクリアしたりはしません。この区別は、単一リクエストと、シーケンシャルおよび並列の両方のバッチで保持されます。これにより、障害発生時にブラウザのキャッシュされた ID から権限を付与することなく、エディターで下書きを保持したままにできます。公開レスポンスには、基盤となるデータベースやプロバイダーのエラー詳細は含まれません。

## 失敗時のセマンティクス {#failure-semantics}

Netron の認可適用パスでは、エラー**コード**を持つプレーンな `TitanError` が送出されます（`AuthError`/`PermissionError` サブクラスではありません）。

| 失敗の種類 | 送出されるエラー | コード / ステータス |
| --- | --- | --- |
| 認証情報なし | `TitanError` | `UNAUTHORIZED` / 401 |
| 無効なトークン | `TitanError` | `UNAUTHORIZED` / 401 |
| 認証済みだがポリシーにより拒否 | `TitanError` | `FORBIDDEN` / 403 |

クラスではなく**コード**で判別してください（例: `err.code === ErrorCode.UNAUTHORIZED` か `ErrorCode.FORBIDDEN`、または HTTP ステータスの 401/403）。`AuthError` / `PermissionError` クラス自体は errors モジュールに存在します（どちらも `TitanError` を継承した `HttpError` を継承しています）が、認証レイヤーはこれらをインスタンス化しないため、`instanceof AuthError` は送出された認証エラーに一致しません。

## アンチパターン {#anti-patterns}

- **メソッド本体内での認証チェック。** ポリシーフレームワークの意味が失われます。`@Auth(...)` を使用してください。インラインでのチェックはポリシーを重複させ、コードベースの他の部分との乖離を招きます。
- **単一のスーパー・スコープ（`'admin'`）。** フラットなスコープモデルは規模の拡大とともに破綻します。最小権限を付与できるよう、階層的なスコープ（`orders:*`、`orders:read`、`orders:write`）を優先してください。
- **認証のみのチェック。** 認証が判断するのは *誰が* 呼び出せるかだけです。*入力が有効かどうか* や *リソースが適切な状態にあるかどうか* は判断しません。`@Validate` やドメインチェックと組み合わせて使用してください。
