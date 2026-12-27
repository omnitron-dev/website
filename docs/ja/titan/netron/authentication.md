---
sidebar_position: 4
id: "ja/titan/netron/authentication"
slug: "/ja/docs/titan/netron/authentication"
title: "認証"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies、および AuthConfig のリファレンスです。"
locale: "ja"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# 認証 {#authentication}

:::info
このページは、`AuthConfig`、PolicyEngine、および `BuiltInPolicies` ライブラリの Netron レイヤー向けリファレンスです。エンドツーエンドの認可機能（権限文法、ユーザーごとのオーバーライド、RLS ブリッジ、監査）については、[認証と認可](../../auth/index.md)から始めてください。以下の `@Auth({policies})` 形式にコンパイルされる高レベルなファサードデコレーターについては、[権限 → スコープ](../../auth/permissions.md#scopes)を参照してください。
:::

Netron は**認証**（呼び出し元は誰か）と**認可**（この呼び出し元にこの操作が許可されているか）を分離しています。2つのマネージャー、1つの共有ポリシーエンジン、そして合成可能なポリシーで構成されます。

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
| `AuthenticationManager` | 認証情報を検証し、認証コンテキストを生成します |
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

アプリケーションの起動時に、認証マネージャーと認可マネージャーを `netron.configureAuth` に渡します。[セッションチュートリアル](../../tutorial/03-auth.md#wire-the-module)では、共有セッションプリセットを PostgreSQL に接続し、HTTP リスナーが起動する前に両方のマネージャーをアタッチしています。

## トランスポート間で統一された呼び出し判定 {#one-invocation-decision-across-transports}

HTTP と永続的な Netron トランスポートは同じ認可判定を使用します。登録されたサービス ACL、宣言されたメソッド要件、次にオプションの `authDefaultDeny` の順で評価されます。認証マネージャーまたは認可マネージャーが欠落していても、明示的に保護されたメソッドが無効化されることはありません。必要な ID プロバイダーおよびポリシープロバイダーを構成してください。十分な権限のないリクエストは、メソッドが実行される前に拒否されます。

`authDefaultDeny: true` を設定した場合、公開メソッドには ACL または明示的な認可宣言が必要です。単なる `@Public()` は公開（exposure）であり、許可（permission）ではありません。意図的な匿名アクセスは明示的に宣言してください。サービスインスタンスが利用不可、または認可メタデータが欠落している場合、チェックをバイパスするのではなくサービス利用不可エラーが発生します。HTTP パイプラインでは、失敗したチェックが通常の診断パスを通るように、構成時にピアロガーが必要です。

サービス選択は認可の前に行われます。バッチ HTTP 呼び出しを含め、ACL およびポリシーの評価には公開されたサービスの正確な ID が使用されます。あるバージョンを選択した際に、別のバージョンの権限が評価されることはありません。

## ゲートウェイを介した転送 {#forwarding-through-a-gateway}

別の Netron エンドポイントでリモートの `Interface` を公開すると、委譲境界（delegation boundary）が作成されます。そのゲートウェイで、転送対象のサービスまたはメソッドに対する `AuthorizationManager` ACL を登録してください。Netron は転送前に、実際の着信呼び出し元をその ACL に対して検証します。ゲートウェイのアップストリーム認証情報によって、そのクライアントにアクセス権が付与されることはありません。ACL が欠落している場合、匿名リクエストや HTTP 認証の免除対象を含め、リクエストは拒否されます。ACL の取り消しは、既存の接続上の後続の呼び出しおよびプロパティ操作にも適用されます。

アップストリームサービス側でも独自のガードが引き続き適用されます。定義が保持するのはトランスポートの制限であり、実行可能な認可ポリシーではないため、ゲートウェイは独自の委譲ポリシーを宣言する必要があります。インターフェースを介した信頼できるローカル呼び出しは、そのインプロセス契約を維持します。狭い範囲のメソッド許可と明示的なサービスバージョンの指定を推奨します。

## 認証コンテキスト {#auth-context}

すべての認証済み呼び出しには、以下を含む認証コンテキストが付随します：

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

これが `AuthConfig` ポリシーの照合対象となります（`userId`、`roles`、`permissions` は必須であり、`scopes` はオプションです）。

## `@Auth(config)` — メソッドの構成 {#authconfig--configuring-a-method}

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

同じ構成は、`@Public` を介してインラインでも受け付けられます：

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
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

`AuthConfig` 内で名前によって参照します：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

ポリシー名はヘルパーに示された規約（`role:admin`、`role:any:admin,support` など）に従います。登録時にヘルパーのロジックに基づいて名前が設定されます。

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

`evaluate` に渡されるコンテキストは `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）です。`context.args` は**存在しない**（代わりに `context.method?.args` を使用してください）こと、およびコンテキスト上に DI フックは**存在しない**ことに注意してください。ポリシーに必要な依存関係はクロージャとして取り込んでください。正確な型定義は `netron/auth/policy-engine.ts` および `netron/auth/types.ts` にあります。

## クラスレベルとメソッドレベル {#class-level-vs-method-level}

どちらも機能し、メソッドレベルの指定はそのメソッドに対してクラスレベルを上書きします：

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

よりきめ細かいケースの組み合わせセマンティクスを制御するには、`AuthConfig` の `inherit` / `override` フラグを使用してください。

## リッスン開始前に HTTP 権限を設定する {#install-http-authority-before-listening}

HTTP トランスポートを開始する前に、ネイティブ認証と Cookie セキュリティを構成してください。`afterStart` フックからトランスポートのプライベートなミドルウェアパイプラインに干渉しないでください。その時点ではすでにソケットがリクエストを受け付けられる状態になっています。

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

HTTP サーバーは、単一呼び出しおよびバッチ呼び出しの両方に対して、`listen` 前のピアバインド中にこれらのゲートをインストールします。トランスポート起動後の HTTP セキュリティ構成は拒否されます。初回ログインを二重送信（double-submit）CSRF から免除しても、Origin ゲートからは免除されません。

`httpSecurity.authenticateEndpoint` は組み込みの `/netron/authenticate` エンドポイントを制御します。既存のクライアント向けにデフォルトは `'enabled'` になっています。独自のネイティブサインインサービスを持つアプリケーションでは `'disabled'` に設定してください。設定すると、組み込みルートは認証プロバイダーを実行したり認証コンテキストを返したりせずに 404 を返します。有効な場合は、Cookie が送信されない場合でも構成された Origin ポリシーが強制されます。RPC CSRF 免除リストに含まれていても、このエンドポイントの Origin 検証は免除されません。

Node HTTP トランスポートは、宣言されたまたはストリーミングされたリクエストボディが `maxRequestSize` を超える場合、サービスを呼び出す前に HTTP 413 で拒否します。この拒否が Node のリクエストコールバックから漏れ出してサーバーを終了させることがあってはなりません。また、接続がすでに閉じられた後にレスポンスの準備が完了した場合を含め、クライアントの切断によって保留中のレスポンスストリームもキャンセルされます。

認証情報検証器（credential verifier）はデータベースに対して不透明（opaque）なセッションを解決できるため、JWT は必須ではありません。ロールやセッションの取り消しを次のリクエストに即座に反映させる必要があり、かつ明示的なキャッシュ無効化プロトコルがない場合は、認証トークンキャッシュを無効にしてください。機密性の高い状態遷移では、認証情報を変更するのと同じトランザクション内でセッションの所有権を再確認する必要があります。

`issueTokens` と `clearTokens` はネイティブリクエストスコープを通じて Cookie を発行・削除します。クライアントからトークン発行メタデータや `authContext` を決して受け入れないでください。HTTP トランスポートは検証済みの認証情報から権限を再構築します。`withAuthRLSContext` を使用するサービスは `getCurrentRLSAuthContext()` を通じて現在のサーバースコープを読み取ることができます。匿名呼び出しは、外側のアクターを継承するのではなく、独自の空のスコープを受け取る必要があります。

## 検証失敗とサービス障害の違い {#verification-failure-versus-service-failure}

拒否された認証情報と、利用不可能な認証情報検証器とでは意味が異なります。検証器が正常にチェックしたうえで拒否したトークンに対しては、通常の無効な認証情報の結果を返してください。データベース、ID プロバイダー、または同等の検証インフラストラクチャの障害に対しては `AuthenticationUnavailableError` をスローしてください。ネイティブ認証のタイムアウトも同じ利用不可の結果を使用します。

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

利用不可能な検証器は安定したエラーコード `authentication_unavailable` とともに HTTP 503 を返します。匿名ハンドラーを実行したり Cookie をクリアしたりすることはありません。この区別は、単一リクエストおよび順次・並列バッチの両方で維持されます。これにより、エディターは障害発生時にもキャッシュされたブラウザ ID から権限を付与することなく、下書きを保持できます。パブリックレスポンスでは、基となるデータベースやプロバイダーのエラーは省略されます。

## 失敗時のセマンティクス {#failure-semantics}

Netron の強制パスは、エラー**コード**を保持するプレーンな `TitanError` をスローします（`AuthError` / `PermissionError` サブクラスではありません）：

| 失敗ケース | スローされる例外 | コード / ステータス |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 認証情報なし | `TitanError` | `UNAUTHORIZED` / 401 |
| 無効なトークン | `TitanError` | `UNAUTHORIZED` / 401 |
| 認証済みだがポリシーにより拒否 | `TitanError` | `FORBIDDEN` / 403 |

クラスではなく**コード**で判別してください（例：`err.code === ErrorCode.UNAUTHORIZED` と `ErrorCode.FORBIDDEN`、または 401/403 HTTP ステータス）。`AuthError` / `PermissionError` クラス自体は errors モジュールに存在しますが（どちらも `HttpError` を継承し、`HttpError` は `TitanError` を継承しています）、認証レイヤーはこれらをインスタンス化しないため、`instanceof AuthError` はスローされた認証エラーには一致しません。

## アンチパターン {#anti-patterns}

- **メソッド本体内での認証チェック。** ポリシーフレームワークの意味が失われます。`@Auth(...)` を使用してください。インラインチェックはポリシーを重複させ、コードベースの他の部分との乖離を生みます。
- **単一のスーパー（特権）スコープ（`'admin'`）。** フラットなスコープモデルは規模が大きくなると破綻します。最小権限を付与できるよう、階層的なスコープ（`orders:*`、`orders:read`、`orders:write`）を優先してください。
- **認証・認可のみのチェック。** 認証・認可は*誰が*呼び出せるかを判定するものであり、*入力が有効か*や*リソースが正しい状態にあるか*を判定するものではありません。`@Validate` やドメインチェックと組み合わせてください。
