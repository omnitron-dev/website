---
sidebar_position: 14
id: "ja/omnitron/auth-rbac"
slug: "/ja/docs/omnitron/auth-rbac"
title: "認証と RBAC"
description: "認証、セッション、JWT、RBAC ロール、RLS コンテキスト伝播について解説します。"
locale: "ja"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "f80ab69ed011be8f"
---

# 認証と RBAC {#auth-rbac}

:::info
このページでは、**オペレーター向け**の認証サーフェス（CLI、Web アプリ、MCP、サービス間通信）について説明します。フレームワークに依存しない認可プリミティブ（パーミッション文法、ユーザー単位のオーバーライド、ABAC 条件、RLS ブリッジ、監査証跡）については、[認証と認可](../auth/index.md)からご覧ください。
:::

Omnitron は、コントロールプレーン上で人間のオペレーターおよびマシンアイデンティティを認証します。Web アプリと CLI で共有される実装済みのアカウント管理フローについては、[Console アクセス](./access.md)で解説しています。以下のエンドユーザーアイデンティティに関する例はアプリケーション統合パターンであり、Console の追加ログイン方式ではありません。

## 3つのアイデンティティサーフェス {#three-identity-surfaces}

| サーフェス | 信頼ソース | 認証フロー |
| ---------- | ---------- | ---------- |
| ローカル CLI | OS レベルのファイルパーミッション（Unix ソケット `0o600`） | 暗黙の管理者権限 — JWT 不要 |
| Web アプリ / リモート CLI | `OmnitronAuth.signIn` によって発行された JWT | トークンベースのピア。呼び出しごとに現在の権限を確認 |
| サービス間通信（クラスター、フリート、同期） | 登録済み SSH 接続経由で到達可能なノード固有の署名シークレット | 認証済みピア上の短命な `service_role` JWT |

エコシステム内のアプリは**第4**のサーフェスを追加します。すなわち、いずれかのアプリに対して認証を行うエンドユーザーです。推奨パターン（本番リファレンスで使用されているもの）は次のとおりです。

| お客様のサーフェス | 信頼ソース | 認証フロー |
| ------------------ | ---------- | ---------- |
| エンドユーザー HTTP / WS 呼び出し | *お客様*のアイデンティティアプリが発行した JWT | ファンアウト内のすべてのアプリで同じ JWT を検証 |

## 3つの RBAC ロール {#three-rbac-roles}

| ロール | 継承元 | 実行可能な操作 |
| ------ | ------ | -------------- |
| `viewer` | — | 読み取り専用: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + ライフサイクル: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + 任意コマンド実行、SSH、自動化、shutdown / reloadConfig / secrets / setMetricsEnabled |

レプリケーションの取り込み（ingestion）およびアウトボックスの確認応答（acknowledgement）には、管理者権限またはサービス権限が必要です。オペレーターは診断情報を参照できますが、永続化の証跡を偽造したり、キューに入ったレコードを解放したりすることはできません。

メソッドは `VIEWER_ROLES`、`OPERATOR_ROLES`、`ADMIN_ROLES` を通じて明示的なロールリストを宣言します。`@omnitron-dev/access/roles` の共有階層は、アカウント境界およびターミナル境界におけるライブのプリンシパルチェックもサポートしています。未知のロールには暗黙の付与は一切行われません。

マスターでの人間用トークン検証では、PostgreSQL から現在のアカウントロールを読み取ります。古い JWT のロールクレームによって降格前のロールが維持されることはありません。`OmnitronAccess.describe()` は、実行中サービスのデコレーターおよび Titan の認可ルールから UI カタログを導出します。[失効の動作](./access.md#change-roles-and-revoke-sessions)も参照してください。

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ メソッドごとの完全なロールマップについては、[デーモン / RPC サーフェス](./daemon.md#rpc-surface--omnitrondaemon-service)を参照してください。

## ファンアウトアプリ間での JWT 共有 {#shared-jwt-across-fan-out-apps}

1つのアイデンティティ所有者がユーザートークンを発行し、各バックエンドはその署名を検証して、現在のセッションと付与権限を所有者に問い合わせます。署名の有効性だけでは現在の権限は確定しません。人間用認証情報とサービス認証情報は明示的な発行者の管理下に置き、署名用認証情報は信頼境界ごとに分離してください。

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## 共有認証ファクトリーパターン {#shared-auth-factory-pattern}

同梱されている [shared-session プリセット](../titan/modules/shared-session.md)を使用し、アプリケーション所有の `sessionAuthority(sessionId, userId)` アダプターを提供してください。所有者は自身のデータベースを直接読み取り、他のバックエンドは保護された `SessionAuthority` サービスを呼び出します。ブートストラップの配線は1つのワークスペースパッケージで共有しつつ、ポリシー定義はブラウザーセーフな Access レイヤーに保持します。

レジストリ互換モードは `sessionRedis` と `sessionLookup` をサポートしていますが、キャッシュエントリを自動的に復元することはありません。キャッシュの復元と失効は同一のシリアライズプロトコルを共有する必要があります。Redis でのヒットは、より新しいデータベース上の失効やパーミッション変更が伝播済みであることを証明するものではありません。

## ポリシーエンジンを重複させないアプリケーション権限管理 {#application-authority-without-duplicate-policy-engines}

次の3つの責務を分離して保ってください。

- **Access** は、パーミッションキー、システムロール階層、およびセッションポリシーを評価します。
- **Titan / Titan Auth** は、認証情報を検証し、現在の権限を解決し、呼び出しコンテキストを分離し、トランスポートおよびメソッドのアドミッションを強制します。
- **アプリケーション** は、自身のアカウント、割り当て、およびリソースレコードを所有します。その正規アダプターは一貫性のあるデータベーススナップショットを読み取り、共有述語を使用します。CLI およびブラウザーのコントロールはこの権限を利用します。

再利用可能なアプリケーションパーミッションロールは定義を参照するべきであり、付与権限を各アカウントにコピーすべきではありません。システムランクはそのような定義から分離しておいてください。カスタムロールの名前を変更しても、サービスアイデンティティや管理階層が作成されてはなりません。適用可能な付与権限は和集合（ユニオン）を取りますが、適用可能なセッションポリシーは**すべて**満たす必要があります。割り当てられた定義が欠落している場合は、制限を暗黙に解除するのではなくアクセスを拒否する必要があります。

機密性の高い割り当て変更は、現在のアクター、ターゲット、およびロール定義とともに直列化してください。委任上限（delegation ceiling）を検証し、同じ [Titan データベース トランザクション](../titan/modules/database.mdx)内で監査レコードをコミットしてください。同時変更によって別の管理者の作業を上書きしてしまうのではなく競合を返せるよう、フォームには編集対象のバージョンまたは割り当て情報を含める必要があります。

リフレッシュトークンのローテーション、セッション延長、およびアクセストークン発行も1つのトランザクションにまとめる必要があります。署名または権限ストアの失敗時には、提示されたリフレッシュ認証情報を保持しなければなりません。リポジトリは Titan のトランザクションコンテキスト（トランザクション／セーブポイントの動作を Kysera に委譲します）に参加するため、操作内部で独立したトランザクションを開始してはなりません。互換性キャッシュはコミット後に更新し、認可の判定には使用しないでください。

これらはアプリケーション統合における要件です。shared-session プリセットは、アプリケーションのロール割り当てスキーマ、リフレッシュトークンストア、またはエディターを作成しません。

## 認可の更新を有効化する {#activate-an-authorization-update}

コントローラー、常駐実行オーナー（resident execution owner）、およびアプリケーションランタイムは、それぞれ独立したアーティファクトとして扱ってください。バックエンドのハンドオフが成功するとコントローラーは更新されますが、オーナーやアプリケーションによってすでに読み込まれているコードは置き換わりません。セキュリティロールアウトの完了を宣言する前に、各アーティファクトを確認してください。オーナーの再起動にはアプリケーションのメンテナンスウィンドウが必要です。`handoffSupported` から無停止のオーナーアップグレードが可能であると推測しないでください。

共有セッション権限を使用する場合は、まず互換性のある追加型スキーマ変更を適用し、その後で権限サービス、そのコンシューマー、およびアカウント管理 UI を更新してください。権限エンドポイントは明示的に設定してください。同時の Netron クライアントには一意のルーティングアイデンティティを付与してください。共有の診断ラベルはアイデンティティではありません。アーティファクトを起動する前に、そのブートストラップアダプターとアプリケーションが同じ Titan ランタイムを解決していることを確認してください。

`omnitron access show --json` と Console の **Access** を比較する際は、それぞれのアイデンティティの違いを考慮してください。オーナー専用のローカルソケットはローカル管理者権限を付与するのに対し、ブラウザーはサインイン済みアカウントのロールを持ちます。実際のトークントランスポートを通じて `viewer` と `operator` を検証し、拒否されるメソッドへの直接呼び出しも含めて確認してください。ナビゲーション項目を非表示にするだけではパーミッションチェックになりません。接続中にテストアカウントのロールを変更してセッション失効を検証し、確認後は一時アカウントとそのセッションを削除してください。

コードのロールバック中も追加されたカラムは保持してください。新しいパーミッション割り当てやセッション制限が一度使用されると、スキーマを読み取れたとしてもそれらを無視する古いアーティファクトは安全なロールバック対象ではありません。復元する前に、データ互換性と認可セマンティクスの両方を確認してください。

## トークンキャッシュ {#token-cache}

shared-session プリセットおよび Omnitron デーモンは、認証結果のキャッシュを無効にしています。署名検証は独立してキャッシュできます。Netron は永続的なトークンベースのピアに対して呼び出しごとに再検証を行うため、再接続しなくてもライブでのロール変更がメソッドゲートに反映されます。別のアプリケーションが明示的にキャッシュを有効にした場合でも、有効期限（expiry）によってキャッシュ結果の上限が制限されます。

権限ストアの障害は引き続き 503 となります。古い認可情報をそのまま許可することはありません。実行中の操作は受け入れ時点のコンテキストを保持するため、重要な変更操作ではトランザクションレベルの所有権チェックおよび権限チェックを追加で使用する必要があります。

## `cnf.fp` によるトークンバインディング {#token-binding-via-cnffp}

標準の JWT 認証には1つ弱点があります。盗まれた短命トークンでも、有効期限が切れるまでは機能してしまう点です。**`cnf.fp` は JWT をリフレッシュチェーンにバインドします** — チェーンがローテーションまたは失効されると、有効期限前であっても JWT は即座に無効になります。

仕組みは次のとおりです。

1. アイデンティティアプリがリフレッシュトークンを発行し、その ID `rtid` を記録します。
2. アクセス JWT を生成（mint）する際、JWT クレームに `cnf.fp = HMAC(secret, rtid)` を刻印します。
3. 各バックエンドは、署名とセッションを検証した後、さらに次の処理を行います。
   a. 正規の権限スナップショットから、そのセッションで**現在有効な**リフレッシュトークン ID を検索します。
   b. `HMAC(secret, currentRtid)` を計算します。
   c. `cnf.fp` が一致しない場合は 401 として拒否します。

その結果、リフレッシュチェーンがローテーションされた場合（ユーザーが別の場所でサインインした場合）や失効された場合（ユーザーがパスワードを変更した場合）、`exp` を待たずに JWT は即座に機能しなくなります。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC シークレットは慣例的に JWT 署名鍵と同じものを使用します。これにより、ローテーション面を1つにまとめ、`kid` メカニズムで処理できます。

## リフレッシュトークンのローテーション {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

リフレッシュトークンは**1回限り使用可能**です。`rtid_N` を使用するとそれは無効化され、`rtid_N+1` が生成されます。古いリフレッシュトークンの再利用は、トークン盗難の強い兆候となります。

## マルチキー JWT 検証（ダウンタイムなしのローテーション） {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

発行時には、JWT ヘッダーに `kid: 'k2025-04'` を設定します。検証側は `kid` によって一致する鍵を選択します。ローテーションは次の手順で行います。

1. 新しい `kid` の下に新しい鍵を追加します。
2. 新しい `kid` での署名を開始します（すべての箇所で協調デプロイを行います）。
3. 古い鍵によるすべてのトークンが期限切れ（`exp`）になるまで待ちます。
4. `verificationKeys` から古い鍵を削除します。

ダウンタイムゼロ、強制サインアウトもゼロです。

## RLS コンテキスト伝播 {#rls-context-propagation}

Netron の認証マネージャーは呼び出しメタデータに `authContext` を設定し、**呼び出しラッパー（invocation wrapper）**がそれを kysera の RLS スコープへマッピングすることで、Postgres ポリシーが適切なセッション変数を参照できるようになります。

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

認証済みの呼び出しは、その呼び出しの間 RLS コンテキストをインストールします。Kysera RLS プラグインで構成されたリポジトリはそのコンテキストを読み取ります。このラッパーは、認証コンテキストを持たない呼び出しをアプリケーションのパブリックメソッドおよびデータベースポリシーへとそのまま通過させます。

:::note{title="1つのラッパー、2つの適用箇所"}
`transport/http/server.ts` はリクエスト単位でこれを適用します。すべてのソケットトランスポート（WebSocket、TCP、Unix）は `remote-peer.ts` を通じてディスパッチされ、`CALL` ブランチで呼び出し単位に同じラッパーを適用し、同一形状のメタデータマップを構築するため、HTTP 向けに書かれたラッパーがそのまま動作します。

最近までは HTTP 側のみが存在しており、WebSocket 経由で到着した呼び出しは **RLS コンテキストなし**で実行されていました。これはフェイルオープンではなくフェイルクローズ（kysera が `SELECT` に成立不可能な述語を与え、`UPDATE` / `DELETE` が1行も更新しないようにする挙動）で失敗したため、単に空のリアルタイムページとして表面化していました。エラーではなくデータなしのように見えたことが、長らく見過ごされていた理由です。
:::

## エンドユーザー RBAC 向けのロール階層パターン {#role-hierarchy-patterns-for-end-user-rbac}

アプリケーション独自のロールシステム（上記のオペレーターロールとは別個のもの）については、階層を宣言し、優先順位の処理はライブラリ関数に委ねてください。

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

階層を一元化することで、機能ごとのアドホックなチェックが不要になります。階層的な可視性（検索結果、プロフィール表示）や階層的なモデレーション（誰が誰を BAN できるか）も、これらのプリミティブから構成できます。

## 匿名エンドポイントおよびサービス間エンドポイント {#anonymous-and-service-to-service-endpoints}

メソッドごとに 3 つの認証形式があります。

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

master から node へのパスは、`cluster/mesh-link.ts` および `cluster/slave-connector.ts` に実装されています。node の登録済み SSH 接続を使用してその node の署名シークレットを取得し、issuer が `omnitron` でロールが `service_role` の HS256 JWT（デフォルトの有効期間は 5 分）を発行したうえで、永続ピアを認証します。各 RPC はそのアイデンティティを明示的に許可する必要があります。`CONTROL_PLANE_ROLES` と `CONTROL_PLANE_READ_ROLES` により、この区別を再利用できるようになっています。

マシンアイデンティティは人間のロール階層の外側にあります。これによりアカウント管理や対話型 SSH の権限が付与されることはありません。`service_role` を持つ人間用アカウントを作成したり、Console セッションをマシン資格情報として再利用したり、ロールランクからマシンアクセスを推測したりしないでください。

## API キーパターン（ヘッドレス統合向け） {#api-key-pattern-for-headless-integrations}

対話型サインインを経由すべきでない CI エージェント、パートナー統合、またはスクリプト化されたクライアント向けには、次のようにします。

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

次に、auth manager で JWT または API キーのいずれかを受け入れます。

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API キーは JWT ロールよりも狭い独自のスコープリストを保持するため、キーが漏洩しても許可した範囲の扉しか開かれません。

## TOTP / WebAuthn による第 2 要素 {#totp--webauthn-second-factor}

人間のユーザー（特に管理者）には、サインイン時に第 2 要素を要求します。

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / パスキーはより強力ですが、フローの形式は同じです。

現在、Console には MFA の登録または検証フローがありません。保存されている `totpEnabled` / `pgpEnabled` フィールドは MFA を実装するものではありません。`requiresMfa` は強制される Titan RPC オプションではありません。将来的な第 2 要素ゲートでは、UI がその機能を表示する前に、サーバー側で証明を検証し、現在のセッションにバインドして、共有認可パス内で強制する必要があります。

## インストール所有者としてペアリング済みアカウントを復旧する {#installation-owner-recovery}

*Protocol v1（Omnitron 0.4.17 以降）。* 事前登録された 1 人のインストール所有者は、アプリケーションへのアクセス権を失った後、参加アプリケーション内のペアリング済みアカウントのパスワードを置換できます。通常のパスワード変更とは異なり、デーモンロールやローカルの Unix ソケットだけではこのアイデンティティを確立できません。

### インストールのコミッショニング {#commissioning-owner-recovery}

1. **所有者パスキーを作成する:** Console の HTTPS オリジン上で `/auth/owner-recovery/enroll` を開き、ユーザー検証付きの ES256 パスキーを作成して、`id`、`publicKey`（SPKI PEM）、および `userHandle` をエクスポートします。オフラインの Ed25519 コミッショニングキーはプロビジョニングホスト上に保管してください。
2. **マニフェストにオフラインで署名する:** 不変のインストール／所有者／サブジェクト ID、正のジェネレーション番号、正確な HTTPS オリジン、コントローラーおよび受信者の公開鍵、エクスポートしたパスキー記述子、および `enrollmentTokenHash`（所有者に非公開で渡されるランダムな 32 バイト base64url 登録トークンの小文字 SHA-256 ハッシュ）を設定します。

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **独立したデュアルストアをプロビジョニングする:** 独立したバックアップ／リストアポリシーを持つ別々の `0700` ディレクトリ内に、デーモンが所有する 2 つの空の `0600` 通常ファイル（`databasePath` と `continuityPath`）を作成します。SQLite は両方のファイルにまたがるロールバック用スーパージャーナルを使用して、単一ストアのスナップショットロールバックを検出します。
4. **コントローラーを設定する:** `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath`、および `commission`（署名済みマニフェスト）を含むデーモン所有の `0600` オーソリティ JSON を書き込み、master の `~/.omnitron/config.json` に `ownerRecovery.authorityFile` を設定します。slave がオーソリティサービスを公開することはありません。
5. **サインイン中にペアリングする:** 所有者はアクティブなアプリケーションセッションからペアリングを開始し、Console 上で登録トークンを送信してパスキーを検証します。`OmnitronOwnerRecovery.enroll` は **8 個の単回使用 128 ビットオフラインリカバリーコード** を 1 度だけ返します — 認証器とは別に保管してください。オーソリティは保留中のレビューを `64` 件までに制限し、オフラインコードの試行回数を 5 分あたり `8` 回に制限します。

### 5 ステップのランタイムリカバリープロトコル {#owner-recovery-runtime-protocol}

1. **開始（Begin）:** アプリケーションバックエンドが認証済み Netron 経由で `OmnitronOwnerRecovery@1.0.0.begin` を呼び出し、インテントダイジェストと 5 分間の期限を、有効期限付きの非公開ブラウザセッションにバインドします。
2. **承認（Approve）:** コントローラーの登録済み HTTPS オリジン（`/auth/owner-recovery`）上で、所有者が WebAuthn アサーションを検証し、1 つのオフラインコードを `approve` に送信して、コードをアトミックに消費するとともにサブジェクトロックを取得します。
3. **返却（Return）:** コントローラーは短命で単回使用の継続トークンを証明を行ったブラウザのみに発行し、そのブラウザは同一ブラウザのセッションチェックを伴ってアプリケーションの登録済み HTTPS コールバックへ POST 送信します。
4. **請求および適用（Claim & apply）:** 所有者がアプリケーションオリジン上で新しいパスワードを入力します。アプリケーションは `claim` を呼び出してドメイン分離されたグラントを取得し、`ApplicationOwnerRecovery@1.replaceOwnPassword` を実行して、パスワード検証子の更新、セッション失効エポックの進行、および署名済みレシートの書き込みを 1 つのトランザクションで行います。
5. **確認応答／調整（Acknowledge / reconcile）:** アプリケーションは署名済みレシートを `OmnitronOwnerRecovery.acknowledge` に送信します。`claim` の後に応答が失われた場合、`OmnitronOwnerRecovery.status` および `cancel` が署名済みの `receipt-query` / `fence` 認可を返し、アプリケーションはそれを自身の `ApplicationOwnerRecovery@1` サービスに対して実行します（`cancel` は未請求の操作のみをクローズし、リトライしても操作 ID だけから権限を再発行することはできません）。

[アプリケーション統合](../titan/modules/auth.mdx#owner-recovery-protocol) · [コミッショニングおよびリカバリープロトコル](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket での認証 {#auth-in-websockets}

WS 認証は **アップグレードリクエスト** 時のみ検証されます。

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

アップグレード後、Netron は資格情報を非公開で保持し、各呼び出しの前にその権限を再検証します。変更されたロールはメソッドゲートに到達し、失効または期限切れとなった資格情報は拒否されます。認証資格情報がシリアライズされたコンテキストに公開されることはありません。

ソケットが開いている間のトークンローテーションについては、クライアントが `token.expiring-soon` プッシュを受信し、HTTP 経由でトークンを更新して WS に再接続します。アプリケーションは明示的に有効化された認証タスクを使用することもできます。HTTP Cookie のみを使用するアプリケーションは、確立済みの更新フローを維持する必要があります。

## プライベートランタイムストレージ {#private-runtime-storage}

POSIX システムでは、ランタイムディレクトリは `0700` に、状態ファイル、バックアップファイル、およびジャーナルファイルは `0600` に保護（シール）されます。シール処理では、末尾のシンボリックリンクをたどらずに対象を開き、その種別と所有者を確認したうえで、その開かれたファイルに対してパーミッションを変更し、結果を検証します。共有されたハードリンクファイルおよび互換性のない所有者は拒否されます。パーミッション変更の失敗は、安全でないバックアップの成功ではなく、操作の失敗として扱われます。

メインファイルは必ず存在している必要があります。任意の SQLite 補助ファイル `-wal` / `-shm` の欠落は許容されますが、その他のアクセスエラーは伝播します。プライベートランタイムファイルの代替としてシンボリックリンクを使用しないでください。これらのチェックは POSIX 固有であり、Windows デプロイでは同等の所有者限定 ACL ポリシーが必要です。また、これらは書き込み可能な親ディレクトリを特権ローカルプロセスに対するサンドボックスへと変えるものではありません。

## 監査ログ {#audit-logging}

デーモンは `AuditService` を通じてコントロールプレーンのイベントを保存します。現在のワイヤフィールドは `action`、`resourceType`、`resourceId`、および `details` であり、アクターのアイデンティティはリクエストコンテキストから取得されます。イベントは Console の **Audit** ページまたは `omnitron audit` から参照できます。

アカウント作成、ロール変更、およびセッション失効では、変更と同じ PostgreSQL トランザクション内に監査行が書き込まれます。監査の書き込みに失敗すると、それらはロールバックされます。対話型 SSH では、ホストトラストの変更またはセッション開始の前に監査書き込みの成功が必須であり、ライフサイクル完了の記録はベストエフォートで行われます。古い運用パスの多くでは、可用性を維持するために現在もベストエフォートの監査が使用されています。これらの保証はそれぞれ異なるため、一律にフェイルクローズの監査ポリシーとして表現してはなりません。

新しいアカウントおよびターミナルの監査詳細からは、トークン、パスワード、SSH 鍵、コマンド、およびターミナルのトランスクリプトが除外されます。データベーストレイルは改ざん検知可能な外部アーカイブではないため、その特性を必要とするデプロイでは別途管理された監査シンクが必要です。

## アンチパターン {#anti-patterns}

- **カスタム HTTP ルートにおける RPC サーフェスよりも弱い認証チェック。** どちらのパスからも、常に同じアクセス述語（`assertAccess`、`requireRole`）を呼び出してください。
- **URL 内のトークン。** プロキシログ、ブラウザ履歴、Referer ヘッダーに残ります。常に `Authorization: Bearer` を使用してください。
- **重要な操作での `cnf.fp` の欠如。** 15 分の JWT は読み取り API には問題ありませんが、破壊的なアクションではローテーション時に即座に無効化されるよう、トークンバインディングを優先してください。
- **「内部」サービスに対する RLS のスキップ。** 内部呼び出し元も独自の AuthContext を保持しており、アイデンティティアプリ自身のクエリであっても多層防御として RLS の恩恵を受けます。
- **スコープのない API キー。** スコープを持たない API キーは、実質的にフル権限の資格情報と同じです。常にスコープリストを必須にしてください。
- **すべてに 1 つのキーを使い回すこと。** ローテーションや失効をきめ細かく行えるよう、統合ごとにキーを分離してください。
- **トークンのログ出力。** デバッグレベルであっても、ログ内の JWT を使えばログへのアクセス権を持つ誰もがユーザーになりすますことができます。失敗時にはトークン全体ではなく、`kid` と `code` をログに記録してください。
- **変更を行うエンドポイントでの `allowAnonymous: true`。** 明示的であるべきです。読み取り専用の自動検出であれば問題ありませんが、状態を変更するものはすべて認証を必須にする必要があります。

## 関連項目 {#see-also}

- [Daemon / 認証フロー](./daemon.md#auth-flow) — デーモン自身の認証
- [Console アクセス](./access.md) — アカウント管理と有効なパーミッション
- [SSH ワークスペース](./terminal.md) — ピン留めされたターミナルと所有権
- [サービスリファレンス](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess`、およびターミナルメソッド
- [ベストプラクティス / 共有認証](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT モジュールリファレンス
- [`titan-database`](../titan/modules/database.mdx) — RLS プラグイン
