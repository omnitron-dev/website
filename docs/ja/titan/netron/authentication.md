---
sidebar_position: 4
id: "ja/titan/netron/authentication"
slug: "/ja/docs/titan/netron/authentication"
title: "認証"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies、AuthConfig のリファレンス。"
locale: "ja"
canonicalId: "titan/netron/authentication"
canonicalSha256: "840d9a8e0764ad0e"
---

# 認証 {#authentication}

:::info
このページは、`AuthConfig`、PolicyEngine、および `BuiltInPolicies` ライブラリに関する Netron レイヤーのリファレンスです。エンドツーエンドの認可機能（パーミッション文法、ユーザー単位のオーバーライド、RLS ブリッジ、監査）については、[認証と認可](../../auth/index.md)からご覧ください。以下の `@Auth({policies})` 形式へコンパイルされる高レベルなファサードデコレーターについては、[パーミッション → スコープ](../../auth/permissions.md#scopes)を参照してください。
:::

Netron は**認証**（呼び出し元は誰か？）と**認可**（この呼び出し元にこの操作が許可されているか？）を分離しています。2 つのマネージャー、1 つの共有ポリシーエンジン、そして合成可能なポリシーで構成されます。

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
| `AuthenticationManager`  | 資格情報を検証し、認証コンテキストを生成する |
| `AuthorizationManager`   | 認証コンテキストに対してポリシーを評価する |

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

## トランスポート横断での単一呼び出し判定 {#one-invocation-decision-across-transports}

HTTP および永続的な Netron トランスポートでは、同一の認可判定フローを使用します。すなわち、登録されたサービス ACL、宣言されたメソッド要件、続いてオプションの `authDefaultDeny` の順に評価されます。認証マネージャーまたは認可マネージャーが欠落していても、明示的に保護されたメソッドが無効化されることはありません。必要な ID プロバイダーおよびポリシープロバイダーを設定してください。十分な権限のないリクエストは、メソッドが実行される前に拒否されます。

`authDefaultDeny: true` が有効な場合、公開されたメソッドには ACL または明示的な認可宣言が必要です。素の `@Public()` は公開（エクスポージャー）を意味するものであり、許可（パーミッション）ではありません。意図的な匿名アクセスは明示的に宣言してください。サービスインスタンスが利用できない場合や認可メタデータが欠落している場合は、チェックをバイパスするのではなく、サービス利用不可エラー（service-unavailable error）が発生します。失敗したチェックが通常の診断パスを通るようにするため、HTTP パイプラインでは設定時にピアロガー（peer logger）が必要です。

サービス選択は認可の前に行われます。バッチ HTTP 呼び出しを含め、ACL およびポリシー評価には実際に公開されたサービス ID が使用されます。あるバージョンを選択した際に、別のバージョンのパーミッションが評価されることはありません。

## ゲートウェイ経由の転送 {#forwarding-through-a-gateway}

別の Netron エンドポイントでリモートの `Interface` を公開すると、委任境界（delegation boundary）が作成されます。そのゲートウェイにおいて、転送されるサービスまたはメソッドに対して `AuthorizationManager` ACL を登録してください。Netron は転送前に、実際の着信呼び出し元をその ACL に対してチェックします。ゲートウェイのアップストリーム資格情報によってクライアントへアクセス権が付与されることはありません。ACL が欠落している場合、匿名リクエストや HTTP 認証の免除対象を含め、リクエストは拒否されます。ACL の失効は、既存接続上の後続の呼び出しおよびプロパティ操作にも適用されます。

アップストリームサービス側でも引き続き独自のガードが適用されます。定義が保持するのはトランスポート制限であり、実行可能な認可ポリシーではないため、ゲートウェイは独自の委任ポリシーを宣言する必要があります。インターフェースを介した信頼済みローカル呼び出しは、そのインプロセス契約を維持します。狭い範囲のメソッド付与と明示的なサービスバージョンの指定を優先してください。

## 認証コンテキスト {#auth-context}

認証されたすべての呼び出しは、以下を含む認証コンテキストを保持します：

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

`AuthConfig` ポリシーはこれに対して照合を行います（`userId`、`roles`、`permissions` は必須であり、`scopes`、`claims`、`token`、`metadata` はオプションです）。

## `@Auth(config)` — メソッドの設定 {#authconfig--configuring-a-method}

`AuthConfig`（`@omnitron-dev/titan/decorators` からインポート）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.47
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.47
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

同じ設定を `@Public` を通じてインラインで渡すこともできます：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

プロジェクトごとにどちらか一方のスタイルを選択してください。

## `BuiltInPolicies` — 再利用可能なポリシー定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 名前空間は、ポリシーエンジンに登録できるポリシー定義を生成します：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.47: requireAuth, requireAnyPermission,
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

ポリシー名はヘルパーに示されている命名規則（`role:admin`、`role:any:admin,support` など）に従います。登録時にヘルパーのロジックに基づいて名前が設定されます。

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

`evaluate` に渡されるコンテキストは `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）です。`context.args` は**存在しない**（代わりに `context.method?.args` を使用してください）こと、またコンテキスト上に DI フックも**存在しない**（ポリシーが必要とする依存関係はクロージャでキャプチャしてください）ことに注意してください。任意の `@Public()` サービスメソッド内では、`@omnitron-dev/titan/netron` の `getCurrentInvocationContext()` を通じて現在の呼び出しの検証済み認証情報およびリクエストメタデータを読み取ることができます。

## 監査ログ、セッション、オリジンチェック、WebSocket 認証 {#audit-sessions-origin-and-ws-auth}

ポリシーエンジンに加えて、`@omnitron-dev/titan/netron/auth` および `@omnitron-dev/titan/netron/transport/websocket` は、関連するセキュリティ構成要素をエクスポートしています：

| エクスポート | エントリーポイント | 役割 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | ファイルまたはインメモリシンクを使用した構造化認証・RPC 監査ログ |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | サーバーサイドのセッション追跡および失効チェック |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Cookie 認証されたブラウザリクエストに対する厳密な `Origin` 検証 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | HTTP-only Cookie または `Authorization: Bearer` トークンのいずれかを受け入れる |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | アップグレードハンドシェイクの認証および呼び出しごとの WS 資格情報の再検証 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 信頼済みローカルトランスポート（例：`0600` の Unix ソケット）に固定のアンビエント `AuthContext` をバインドする |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS ガードデコレーターおよび認証から RLS コンテキストへのマッパー |

## サービスレベルの ACL とメソッドレベルの `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` は `v0.4.47` ではメソッドレベル専用です"}
`@Service` クラス宣言に `@Auth(...)` を配置**しないでください**。`@Auth` はメソッドデコレーターとして型定義されており、Netron の認可処理はメソッドレベルの `METHOD_AUTH` メタデータのみを検査します（クラスレベルの `@Auth` や `AuthConfig.inherit` / `override` は読み取りません）。
:::

サービスのすべてのメソッドにデフォルトポリシーを適用しつつ個別のメソッドで上書きするには、`AuthorizationManager` にサービス ACL を登録し（メソッド ACL 上で `__override: true` を使用してサービスデフォルトを置換します）、`NetronOptions` で `authDefaultDeny: true` を有効にします。これは `new Netron(logger, { authDefaultDeny: true })` または `Application.create({ config: { netron: { authDefaultDeny: true } } })` を通じて設定できます（注意：`netron.configureAuth(...)` は `{ tokenTransport?, allowedOrigins?, httpSecurity? }` のみを受け取り、`authDefaultDeny` は受け取りません）。`Netron` の外部でスタンドアロンの ACL チェックを行う場合は、`new AuthorizationManager(logger, { authDefaultDeny: true })` に `{ authDefaultDeny: true }` を直接渡してください（スーパー管理者バイパスの前に一致する ACL が必要となり、スタンドアロンの `AuthorizationManager` はメソッドデコレーターを検査しません）：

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

## リッスン開始前の HTTP 権限の設定 {#install-http-authority-before-listening}

HTTP トランスポートを起動する前に、ネイティブ認証および Cookie セキュリティを設定してください。`afterStart` フックからトランスポートのプライベートなミドルウェアパイプラインへアクセスしないでください。その時点ではすでにソケットがリクエストを受け付けられる状態になっている可能性があります。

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

HTTP サーバーは、単一呼び出しとバッチ呼び出しの両方について、`listen` 前のピアバインディング時にこれらのゲートをインストールします。トランスポートの起動後に HTTP セキュリティを設定しようとすると拒否されます。初回ログインをダブルサブミット CSRF から免除しても、Origin ゲートからは免除されません。

`httpSecurity.authenticateEndpoint` は組み込みの `/netron/authenticate` エンドポイントを制御します。既存クライアントとの互換性のため、デフォルトは `'enabled'` です。独自のネイティブサインインサービスを持つアプリケーションでは `'disabled'` に設定してください。その場合、組み込みルートは資格情報プロバイダーを実行したり認証コンテキストを返したりせずに 404 を返します。有効な場合、Cookie が送信されていないときでも、設定された Origin ポリシーを強制します。RPC CSRF 免除リストによってこのエンドポイントが Origin 検証から免除されることはありません。

Node HTTP トランスポートは、`maxRequestSize` を超える宣言済みまたはストリーミングされたリクエストボディを、サービスを呼び出す前に HTTP 413 で拒否します。この拒否処理が Node のリクエストコールバックから抜け出してサーバーを終了させることがあってはなりません。また、接続がすでに閉じられた後にレスポンスの準備が完了した場合を含め、クライアントの切断によって保留中のレスポンスストリームもキャンセルされます。

資格情報ベリファイアはデータベースに対して不透明な（opaque）セッションを解決でき、JWT は必須ではありません。`AuthenticationManager` は検証済みトークンをデフォルトでキャッシュし（TTL `60_000` ms、`10_000` エントリー）、1 つのプリンシパルを共有する 2 つのトークンまたはデバイスが `contextTokens` 内で独立した状態を保てるよう許可ごとに `AuthContext` をシャロークローンし（`bindToken`）、メソッドスコープのサービストークン向けにサーバー側で解決した `{ transport, serviceName, methodName }` を `validateToken(token, target)` へ渡し、キャッシュの無効化がインフライトのチェックと競合した場合には `AuthenticationUnavailableError`（HTTP `503`）を返します。ソース側でセッションを失効させた後は、**すべての**サービングインスタンス上のローカルキャッシュを無効化してください（無効化の前にソースの変更をコミットしたうえで `netron.revokeToken` / `netron.revokeUserSessions` を呼び出します）。あるいは、インスタンス間の無効化なしに直後の HTTP またはライブ WebSocket 呼び出しで失効を即座に有効にする必要がある場合は、認証トークンキャッシュを無効化してください。機密性の高い状態遷移では、資格情報を変更するのと同じトランザクション内でセッション所有権を再チェックする必要があります。

`issueTokens` と `clearTokens` は、ネイティブリクエストスコープを通じて Cookie を発行します。クライアントからトークン発行メタデータや `authContext` を決して受け入れないでください。HTTP トランスポートは検証済みの資格情報から権限を再構築します。`withAuthRLSContext` を使用するサービスは `getCurrentRLSAuthContext()` を通じて現在のサーバースコープを読み取ることができます。匿名呼び出しは、外側のアクターを継承するのではなく、独自の空のスコープを受け取る必要があります。

## 検証失敗とサービス障害の違い {#verification-failure-versus-service-failure}

拒否された資格情報と利用できない資格情報ベリファイアには異なる意味があります。ベリファイアが正常にチェックを行って拒否したトークンに対しては、通常の無効な資格情報の結果を返してください。データベース、ID プロバイダー、または同等の検証インフラストラクチャの障害に対しては、`AuthenticationUnavailableError` をスローしてください。ネイティブ認証タイムアウトも同じ利用不可の結果を使用します。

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

利用できないベリファイアは、安定したエラーコード `authentication_unavailable` とともに HTTP 503 を返します。匿名ハンドラーを実行したり、Cookie をクリアしたりすることはありません。この区別は、単一リクエストおよびシーケンシャル・パラレルの両方のバッチで保持されます。これにより、障害発生時にキャッシュされたブラウザ ID から権限を付与することなく、エディターが下書きを保持できるようになります。公開レスポンスでは、基盤となるデータベースやプロバイダーのエラー詳細は省略されます。

## 失敗時のセマンティクス {#failure-semantics}

Netron の適用パスは、エラー**コード**を保持するプレーンな `TitanError` をスローします（`AuthError`/`PermissionError` サブクラスではありません）：

| 失敗の内容 | スローされる例外 | コード / ステータス |
| --- | --- | --- |
| 認証情報なし | `TitanError` | `UNAUTHORIZED` / 401 |
| 無効なトークン | `TitanError` | `UNAUTHORIZED` / 401 |
| 認証済みだがポリシーにより拒否 | `TitanError` | `FORBIDDEN` / 403 |

クラスではなく**コード**で判別してください（例：`err.code === ErrorCode.UNAUTHORIZED` と `ErrorCode.FORBIDDEN`、または HTTP ステータス 401 / 403）。errors モジュールには `AuthError` / `PermissionError` クラスが存在します（どちらも `HttpError` を継承し、`HttpError` は `TitanError` を継承しています）が、認証レイヤーはそれらをインスタンス化しないため、`instanceof AuthError` はスローされた認証エラーに一致しません。

## アンチパターン {#anti-patterns}

- **メソッド本体内での認証チェック。** ポリシーフレームワークの意味が失われます。`@Auth(...)` を使用してください。インラインのチェックはポリシーを重複させ、コードベースの他の部分との乖離を招きます。
- **単一のスーパースコープ（`'admin'`）。** フラットなスコープモデルは、規模の拡大に伴い破綻します。最小権限を付与できるよう、階層的なスコープ（`orders:*`、`orders:read`、`orders:write`）を優先して使用してください。
- **認証のみのチェック。** 認証は*誰が*呼び出せるかを判断するものです。*入力が有効かどうか*や*リソースが適切な状態にあるか*までは判断しません。`@Validate` やドメインチェックと組み合わせてください。
