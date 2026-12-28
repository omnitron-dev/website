---
sidebar_position: 4
id: "ja/titan/netron/authentication"
slug: "/ja/docs/titan/netron/authentication"
title: "認証"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies、AuthConfig。"
locale: "ja"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# 認証 {#authentication}

:::info
このページは、`AuthConfig`、PolicyEngine、および `BuiltInPolicies` ライブラリに関する Netron レイヤーのリファレンスです。エンドツーエンドの認可機能（パーミッション文法、ユーザー単位のオーバーライド、RLS ブリッジ、監査）については、[認証と認可](../../auth/index.md)からご覧ください。下記の `@Auth({policies})` 形式にコンパイルされる高レベルのファサードデコレーターについては、[パーミッション → スコープ](../../auth/permissions.md#scopes)を参照してください。
:::

Netron では、**認証**（呼び出し元は誰か？）と**認可**（この呼び出し元にこの操作の実行を許可するか？）を分離しています。2つのマネージャー、1つの共有ポリシーエンジン、そして合成可能なポリシーで構成されます。

インポートパス：

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## 2つのマネージャー {#the-two-managers}

| マネージャー | 役割 |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | 資格情報を検証し、認証コンテキストを生成します |
| `AuthorizationManager`   | 認証コンテキストに対してポリシーを評価します |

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

アプリケーションの起動時に、認証マネージャーと認可マネージャーを `netron.configureAuth` に渡します。[セッションチュートリアル](../../tutorial/03-auth.md#wire-the-module)では、共有セッションプリセットを PostgreSQL に接続し、HTTP リスナーの起動前に両方のマネージャーをアタッチする手順を解説しています。

## トランスポート間で統一された呼び出し判定 {#one-invocation-decision-across-transports}

HTTP および永続的な Netron トランスポートは、同じ認可判定ロジックを使用します。登録済みサービスの ACL、宣言されたメソッド要件、続いてオプションの `authDefaultDeny` の順に評価されます。認証マネージャーや認可マネージャーが欠落していても、明示的に保護されたメソッドが無効化されることはありません。必要な ID プロバイダーとポリシープロバイダーを設定してください。十分な権限を持たないリクエストは、メソッドが実行される前に拒否されます。

`authDefaultDeny: true` が有効な場合、公開されたメソッドには ACL または明示的な認可宣言が必要です。単なる `@Public()` は公開（exposure）を意味するものであり、許可（permission）ではありません。意図的な匿名アクセスは明示的に宣言してください。サービスインスタンスが利用できない場合や認可メタデータが欠落している場合は、チェックをバイパスするのではなく、サービス利用不可エラーを返します。失敗したチェックが通常の診断パスを通るように、HTTP パイプラインでは設定時にピアーロガー（peer logger）が必要です。

サービスの選択は認可の前に行われます。バッチ HTTP 呼び出しを含め、ACL およびポリシーの評価には、実際に公開されたサービス ID がそのまま使用されます。あるバージョンを選択しても、別バージョンのパーミッションが評価されることはありません。

## ゲートウェイ経由の転送 {#forwarding-through-a-gateway}

別の Netron エンドポイントでリモートの `Interface` を公開すると、委任境界（delegation boundary）が作成されます。そのゲートウェイにおいて、転送されるサービスまたはメソッドに対する `AuthorizationManager` の ACL を登録してください。Netron は転送前に実際の受信呼び出し元をその ACL に対してチェックします。ゲートウェイの上流資格情報によってクライアントにアクセス権が付与されることはありません。ACL が欠落している場合は、匿名リクエストや HTTP 認証の免除対象を含め、リクエストは拒否されます。ACL の取り消し（revocation）は、既存の接続における後続の呼び出しおよびプロパティ操作にも適用されます。

上流サービス側でも独自のガードが引き続き適用されます。定義（Definitions）が保持するのはトランスポート制限のみであり、実行可能な認可ポリシーではないため、ゲートウェイは独自の委任ポリシーを宣言する必要があります。インターフェースを介した信頼できるローカル呼び出しでは、インプロセスのコントラクトが維持されます。可能な限り狭い範囲のメソッド許可と明示的なサービスバージョンを指定することを推奨します。

## 認証コンテキスト {#auth-context}

認証されたすべての呼び出しには、次の内容を含む認証コンテキストが引き渡されます：

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

`AuthConfig` のポリシーは、このオブジェクトに対して照合を行います。（`userId`、`roles`、および `permissions` は必須であり、`scopes` はオプションです。）

## `@Auth(config)` — メソッドの設定 {#authconfig--configuring-a-method}

`AuthConfig`（`@omnitron-dev/titan/decorators` からインポート）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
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

同じ設定を `@Public` 内にインラインで記述することもできます：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

プロジェクトごとにいずれかのスタイルに統一してください。

## `BuiltInPolicies` — 再利用可能なポリシー定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 名前空間は、ポリシーエンジンに登録できるポリシー定義を生成します：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` で名前を指定して参照します：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

ポリシー名はヘルパーに示されている規則（`role:admin`、`role:any:admin,support` など）に従います。登録時には、ヘルパーのロジックに基づいて名前が設定されます。

## カスタムポリシー {#custom-policies}

ポリシーは `PolicyDefinition` として定義します：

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

`evaluate` に渡されるコンテキストは `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）です。`context.args` は**存在しない**（代わりに `context.method?.args` を使用します）点、およびコンテキスト上に DI フックは**存在しない**点に注意してください。ポリシーが必要とする依存関係はクロージャでキャプチャしてください。任意の `@Public()` サービスメソッド内では、`@omnitron-dev/titan/netron` の `getCurrentInvocationContext()` を使用して、現在の呼び出しの検証済み認証情報およびリクエストメタデータを取得できます。

## 監査ログ、セッション、OriginチェックおよびWebSocket認証 {#audit-sessions-origin-and-ws-auth}

ポリシーエンジン以外にも、`@omnitron-dev/titan/netron/auth` および `@omnitron-dev/titan/netron/transport/websocket` は関連するセキュリティ構成要素をエクスポートしています：

| エクスポート | エントリーポイント | 役割 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | ファイルまたはインメモリシンクを備えた構造化認証・RPC 監査ログ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | サーバーサイドのセッション追跡および失効チェック |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Cookie 認証されたブラウザリクエストに対する厳密な `Origin` 検証 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | HTTP-only Cookie または `Authorization: Bearer` トークンのいずれかを受け入れ可能にする |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | アップグレードハンドシェイクの認証と、呼び出しごとの WS 資格情報の再検証 |

## クラスレベルとメソッドレベルの比較 {#class-level-vs-method-level}

どちらも利用可能であり、メソッドレベルの設定はそのメソッドにおけるクラスレベルの設定をオーバーライドします：

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

きめ細かな組み合わせのセマンティクスを制御するには、`AuthConfig` の `inherit` / `override` フラグを使用してください。

## リッスン開始前にHTTP認可基盤を設定する {#install-http-authority-before-listening}

HTTP トランスポートを開始する前に、ネイティブ認証および Cookie セキュリティを設定してください。`afterStart` フックからトランスポートのプライベートなミドルウェアパイプラインに干渉しないでください。その時点ではすでにソケットがリクエストを受け付けられる状態になっています。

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

HTTP サーバーは、単一呼び出しおよびバッチ呼び出しの両方に対して、`listen` 前のピアバインディング時にこれらのゲートを組み込みます。トランスポート起動後に HTTP セキュリティを設定しようとすると拒否されます。初回ログインを Double-Submit CSRF から免除しても、Origin ゲートからは免除されません。

`httpSecurity.authenticateEndpoint` は組み込みの `/netron/authenticate` エンドポイントを制御します。既存のクライアント向けにデフォルトは `'enabled'` になっています。独自のネイティブサインインサービスを持つアプリケーションでは `'disabled'` に設定してください。これにより、組み込みルートは資格情報プロバイダーを実行したり認証コンテキストを返したりすることなく 404 を返すようになります。有効になっている場合、Cookie が送信されていなくても設定された Origin ポリシーが強制されます。RPC CSRF 免除リストによってこのエンドポイントが Origin 検証から免除されることはありません。

Node HTTP トランスポートは、`maxRequestSize` を超える宣言済みまたはストリーミングされたリクエストボディを、サービスを呼び出す前に HTTP 413 で拒否します。この拒否処理によって Node のリクエストコールバックから例外が漏れたり、サーバーが終了したりしてはなりません。また、クライアントの切断時には、接続がすでに閉じられた後にレスポンスの準備が整った場合も含め、保留中のレスポンスストリームがキャンセルされます。

資格情報検証器（credential verifier）はデータベースに対して不透明（opaque）なセッションを解決できるため、JWT は必須ではありません。ロールやセッションの失効を直後のリクエストから即座に反映させる必要があり、かつ明示的なキャッシュ無効化プロトコルがない場合は、認証トークンキャッシュを無効にしてください。機密性の高い状態遷移では、資格情報を変更する同一トランザクション内でセッションの所有権を再確認してください。

`issueTokens` および `clearTokens` は、ネイティブのリクエストスコープを通じて Cookie を発行します。クライアントからトークン発行メタデータや `authContext` を決して受け取らないでください。HTTP トランスポートは検証済みの資格情報から権限を再構築します。`withAuthRLSContext` を使用するサービスは、`getCurrentRLSAuthContext()` を通じて現在のサーバースコープを読み取ることができます。匿名の呼び出しは、外側のアクターを継承するのではなく、独自の空のスコープを受け取る必要があります。

## 検証失敗とサービス障害の違い {#verification-failure-versus-service-failure}

拒否された資格情報と、利用不能な資格情報検証器では意味が異なります。検証器が正常にチェックしたうえで拒否したトークンに対しては、通常の無効な資格情報としての結果を返してください。データベース、ID プロバイダー、または同等の検証インフラストラクチャの障害に対しては、`AuthenticationUnavailableError` をスローしてください。ネイティブ認証のタイムアウトでも同じ利用不可の結果が使用されます。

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

検証器が利用不可の場合、安定したエラーコード `authentication_unavailable` とともに HTTP 503 が返され、匿名ハンドラーの実行や Cookie のクリアは行われません。この区別は、単一リクエストおよび逐次・並列の両方のバッチリクエストで保持されます。これにより、障害発生時にブラウザのキャッシュ済み ID から権限を付与することなく、エディターで下書きを保持するといった対応が可能になります。公開されるレスポンスには、背後のデータベースやプロバイダーのエラー詳細は含まれません。

## 失敗時のセマンティクス {#failure-semantics}

Netron の強制パス（enforcement path）は、（`AuthError` / `PermissionError` サブクラスではなく）エラー **code** を保持したプレーンな `TitanError` をスローします：

| 失敗内容 | スローされる例外 | コード / ステータス |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 資格情報なし | `TitanError` | `UNAUTHORIZED` / 401 |
| 無効なトークン | `TitanError` | `UNAUTHORIZED` / 401 |
| 認証済みだがポリシーにより拒否 | `TitanError` | `FORBIDDEN` / 403 |

クラスではなく **code** で判別してください（例：`err.code === ErrorCode.UNAUTHORIZED` と `ErrorCode.FORBIDDEN`、あるいは HTTP ステータスの 401 / 403）。`AuthError` / `PermissionError` クラス自体はエラーモジュールに存在します（いずれも `HttpError` を継承し、`HttpError` は `TitanError` を継承しています）が、認証レイヤーではそれらをインスタンス化しないため、`instanceof AuthError` はスローされた認証エラーに一致しません。

## アンチパターン {#anti-patterns}

- **メソッド本体内での認証チェック。** ポリシーフレームワークの利点を損ないます。`@Auth(...)` を使用してください。インラインのチェックはポリシーを重複させ、コードベースの他の部分との乖離を生みます。
- **単一のスーパースコープ（`'admin'`）。** フラットなスコープモデルは規模が拡大すると破綻します。最小権限の原則を適用できるよう、階層的なスコープ（`orders:*`、`orders:read`、`orders:write`）を使用してください。
- **認証のみのチェック。** 認証は「誰が」呼び出せるかを定義するものであり、「入力が有効かどうか」や「リソースが適切な状態にあるかどうか」を検証するものではありません。`@Validate` やドメインロジックによるチェックと組み合わせてください。
