---
sidebar_position: 4
id: "ja/titan/netron/authentication"
slug: "/ja/docs/titan/netron/authentication"
title: "認証"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies、AuthConfig のリファレンスです。"
locale: "ja"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# 認証 {#authentication}

:::info
このページは、`AuthConfig`、PolicyEngine、および `BuiltInPolicies` ライブラリの Netron レイヤー向けリファレンスです。エンドツーエンドの認可サーフェス（パーミッション文法、ユーザー単位のオーバーライド、RLS ブリッジ、監査）については、[認証と認可](../../auth/index.md)から参照してください。以下の `@Auth({policies})` 形式にコンパイルされる高レベルなファサードデコレーターについては、[パーミッション → スコープ](../../auth/permissions.md#scopes)をご覧ください。
:::

Netron は**認証**（呼び出し元は誰か？）と**認可**（この呼び出し元はこの操作を許可されているか？）を分離しています。2 つのマネージャー、1 つの共有ポリシーエンジン、そして合成可能なポリシーで構成されます。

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

| マネージャー | 役割 |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager` | 資格情報を検証し、認証コンテキストを生成します |
| `AuthorizationManager` | 認証コンテキストに対してポリシーを評価します |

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

## トランスポート間で統一された呼び出し判定 {#one-invocation-decision-across-transports}

HTTP および永続 Netron トランスポートは、同じ認可判定ロジックを使用します。すなわち、登録済みサービス ACL、次に宣言されたメソッド要件、最後にオプションの `authDefaultDeny` の順で評価されます。認証マネージャーまたは認可マネージャーが欠落していても、明示的に保護されたメソッドが無効化されることはありません。必要なアイデンティティプロバイダーおよびポリシープロバイダーを設定してください。十分な権限を持たないリクエストは、メソッドが実行される前に拒否されます。

`authDefaultDeny: true` が設定されている場合、公開されたメソッドには ACL または明示的な認可宣言が必要です。素の `@Public()` は公開（エクスポージャー）であり、パーミッションではありません。意図的な匿名アクセスは明示的に宣言してください。利用不可能なサービスインスタンスや認可メタデータの欠落は、チェックをバイパスするのではなく、サービス利用不可エラーを発生させます。HTTP パイプラインは、失敗したチェックが通常の診断パスを通るように、設定時にピアロガーを必要とします。

サービスの選択は認可の前に行われます。バッチ HTTP 呼び出しを含め、ACL およびポリシー評価には正確な公開サービスアイデンティティが使用されます。あるバージョンを選択しても、別のバージョンのパーミッションが評価されることはありません。

## ゲートウェイを介した転送 {#forwarding-through-a-gateway}

リモートの `Interface` を別の Netron エンドポイントで公開すると、委任境界が作成されます。そのゲートウェイで、転送対象のサービスまたはメソッドに対して `AuthorizationManager` ACL を登録してください。Netron は転送前に実際の着信呼び出し元をその ACL と照合します。ゲートウェイの上流資格情報は、そのクライアントにアクセス権を付与しません。ACL が欠落している場合、匿名リクエストや HTTP 認証の免除対象を含め、リクエストは拒否されます。ACL の取り消しは、既存接続における後続の呼び出しおよびプロパティ操作にも適用されます。

上流サービス側でも独自のガードが引き続き適用されます。定義にはトランスポート制限のみが含まれ、実行可能な認可ポリシーは含まれないため、ゲートウェイは独自の委任ポリシーを宣言する必要があります。インターフェースを介した信頼されたローカル呼び出しは、そのインプロセス契約を維持します。狭い範囲のメソッド付与と明示的なサービスバージョンの指定を推奨します。

## 認証コンテキスト {#auth-context}

認証されたすべての呼び出しには、次の要素を含む認証コンテキストが付随します。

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

これが `AuthConfig` ポリシーの照合対象となります（`userId`、`roles`、および `permissions` は必須であり、`scopes`、`claims`、`token`、および `metadata` はオプションです）。

## `@Auth(config)` — メソッドの設定 {#authconfig--configuring-a-method}

`AuthConfig`（`@omnitron-dev/titan/decorators` からインポート）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

同じ設定を `@Public` 経由でインライン指定することもできます：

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
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` で名前によって参照します：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

ポリシー名はヘルパーに示されている規約（`role:admin`、`role:any:admin,support` など）に従います。登録時にヘルパーのロジックに基づいて名前が設定されます。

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

`evaluate` に渡されるコンテキストは `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）です。`context.args` は**存在せず**（代わりに `context.method?.args` を使用します）、コンテキスト上に DI フックも**存在しない**点に注意してください。ポリシーが必要とする依存関係はクロージャーでキャプチャしてください。任意の `@Public()` サービスメソッド内では、`@omnitron-dev/titan/netron` の `getCurrentInvocationContext()` を使用して、現在の呼び出しの検証済み認証およびリクエストメタデータを読み取ることができます。

## 監査ログ、セッション、Origin チェック、および WebSocket 認証 {#audit-sessions-origin-and-ws-auth}

ポリシーエンジン以外にも、`@omnitron-dev/titan/netron/auth` および `@omnitron-dev/titan/netron/transport/websocket` から、補助的なセキュリティ構成要素がエクスポートされています：

| エクスポート | エントリーポイント | 役割 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | ファイルまたはインメモリシンクを使用した構造化認証 / RPC 監査ログ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | サーバー側のセッション追跡および取り消しチェック |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Cookie 認証されたブラウザーリクエストに対する厳密な `Origin` 検証 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | HTTP-only Cookie または `Authorization: Bearer` トークンのいずれかを受理 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | アップグレードハンドシェイクの認証および呼び出しごとの WS 資格情報の再検証 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 信頼されたローカルトランスポート（例：`0600` Unix ソケット）に固定のアンビエント `AuthContext` をバインド |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS ガードデコレーターおよび認証から RLS へのコンテキストマッパー |

## サービスレベルの ACL とメソッドレベルの `@Auth` {#class-level-vs-method-level}

:::warning{title="`v0.4.43` では `@Auth` はメソッドレベル専用です"}
`@Service` クラス宣言に `@Auth(...)` を配置**しないで**ください。`@Auth` はメソッドデコレーターとして型定義されており、Netron のオーソライザーはメソッドレベルの `METHOD_AUTH` メタデータのみを検査します（クラスレベルの `@Auth` や `AuthConfig.inherit` / `override` は読み取りません）。
:::

サービスのすべてのメソッドにデフォルトポリシーを適用しつつ、個別のメソッドでオーバーライドするには、`AuthorizationManager` にサービス ACL を登録し（メソッド ACL で `__override: true` を使用してサービスデフォルトを置き換えます）、`netron.configureAuth(...)` で `authDefaultDeny: true` を有効にします：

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

## リスニング開始前の HTTP 権限のインストール {#install-http-authority-before-listening}

ネイティブ認証および Cookie セキュリティは、HTTP トランスポートを起動する前に設定してください。`afterStart` フックからトランスポートのプライベートなミドルウェアパイプラインに干渉しないでください。その時点ではすでにソケットがリクエストを受け付けられる状態になっています。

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

HTTP サーバーは、単一呼び出しおよびバッチ呼び出しの両方について、`listen` 前のピアバインディング中にこれらのゲートをインストールします。トランスポート起動後の HTTP セキュリティ設定は拒否されます。初回ログインをダブルサブミット CSRF から免除しても、Origin ゲートからは免除されません。

`httpSecurity.authenticateEndpoint` は組み込みの `/netron/authenticate` エンドポイントを制御します。既存クライアントとの互換性のため、デフォルトは `'enabled'` です。独自のネイティブサインインサービスを持つアプリケーションでは `'disabled'` に設定してください。その場合、組み込みルートは資格情報プロバイダーを実行したり認証コンテキストを返したりすることなく 404 を返します。有効になっている場合、Cookie が送信されていなくても設定された Origin ポリシーが強制されます。RPC CSRF 免除リストによってこのエンドポイントの Origin 検証が免除されることはありません。

Node HTTP トランスポートは、宣言されたサイズまたはストリームされたリクエストボディが `maxRequestSize` を超える場合、サービスを呼び出す前に HTTP 413 で拒否します。この拒否処理は Node のリクエストコールバックから漏れ出したりサーバーを終了させたりしてはなりません。また、クライアントの切断は、接続がすでに閉じられた後にレスポンスの準備が完了した場合を含め、保留中のレスポンスストリームをキャンセルします。

資格情報ベリファイアーは、データベースに対して不透明な（opaque）セッションを解決できます。JWT は必須ではありません。ロールやセッションの取り消しを直後のリクエストに反映させる必要があり、かつ明示的なキャッシュ無効化プロトコルが存在しない場合は、認証トークンキャッシュを無効にしてください。機密性の高い状態遷移では、資格情報を変更する同じトランザクション内でセッションの所有権を再確認する必要があります。

`issueTokens` および `clearTokens` はネイティブリクエストスコープを通じて Cookie を発行します。クライアントからトークン発行メタデータや `authContext` を決して受け入れないでください。HTTP トランスポートは検証済みの資格情報から権限を再構築します。`withAuthRLSContext` を使用するサービスは `getCurrentRLSAuthContext()` を通じて現在のサーバースコープを読み取ることができます。匿名呼び出しは、外側のアクターを継承するのではなく、独自の空のスコープを受け取る必要があります。

## 検証の失敗とサービスの失敗 {#verification-failure-versus-service-failure}

拒否された資格情報と、利用不可能な資格情報ベリファイアーでは意味が異なります。ベリファイアーが正常に確認したうえで拒否したトークンに対しては、通常の無効な資格情報の結果を返してください。データベース、アイデンティティプロバイダー、または同等の検証インフラストラクチャの障害に対しては、`AuthenticationUnavailableError` をスローしてください。ネイティブ認証のタイムアウトも同じ利用不可の結果を使用します。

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

利用不可能なベリファイアーは、安定したエラーコード `authentication_unavailable` を伴う HTTP 503 を返します。匿名ハンドラーを実行したり Cookie をクリアしたりすることはありません。この区別は、単一リクエストと、シーケンシャルバッチおよびパラレルバッチの両方で維持されます。これにより、障害発生時にキャッシュされたブラウザーアイデンティティから権限を付与することなく、エディターで下書きを保持できるようになります。パブリックレスポンスからは基盤となるデータベースやプロバイダーのエラーが省略されます。

## 失敗時のセマンティクス {#failure-semantics}

Netron の強制パスは、エラー **code** を持つプレーンな `TitanError` をスローします（`AuthError` / `PermissionError` サブクラスではありません）：

| 失敗内容 | スローされるエラー | コード / ステータス |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 資格情報なし | `TitanError` | `UNAUTHORIZED` / 401 |
| 無効なトークン | `TitanError` | `UNAUTHORIZED` / 401 |
| 認証済みだがポリシーにより拒否 | `TitanError` | `FORBIDDEN` / 403 |

クラスではなく **code** で判別してください（例：`err.code === ErrorCode.UNAUTHORIZED` と `ErrorCode.FORBIDDEN`、あるいは 401 / 403 HTTP ステータス）。`AuthError` / `PermissionError` クラスは errors モジュールに存在しますが（どちらも `TitanError` を継承する `HttpError` を継承しています）、認証レイヤーはこれらをインスタンス化しないため、`instanceof AuthError` はスローされた認証エラーに一致しません。

## アンチパターン {#anti-patterns}

- **メソッド本体での認証チェック。** ポリシーフレームワークの目的を損ないます。`@Auth(...)` を使用してください。インラインチェックはポリシーを重複させ、コードベースの他の部分との乖離を生みます。
- **単一のスーパー・スコープ（`'admin'`）。** フラットなスコープモデルは規模の拡大とともに破綻します。最小権限を付与できるよう、階層的なスコープ（`orders:*`、`orders:read`、`orders:write`）を使用してください。
- **認証のみのチェック。** 認証は「*誰が*呼び出せるか」を判定するものです。「*入力が有効かどうか*」や「*リソースが適切な状態にあるかどうか*」を判定するものではありません。`@Validate` やドメインチェックと組み合わせて使用してください。
