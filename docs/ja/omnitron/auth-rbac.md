---
sidebar_position: 14
id: "ja/omnitron/auth-rbac"
slug: "/ja/docs/omnitron/auth-rbac"
title: "認証と RBAC"
description: "認証、セッション、JWT、RBAC ロール、RLS コンテキスト伝播。"
locale: "ja"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "aa713a3b1988f117"
---

# 認証と RBAC {#auth-rbac}

:::info
このページでは、**オペレーター向け**の認証サーフェス（CLI、Web アプリ、MCP、サービス間通信）について説明します。フレームワークに依存しない認可プリミティブ（パーミッション文法、ユーザー単位のオーバーライド、ABAC 条件、RLS ブリッジ、監査証跡）については、[認証と認可](../auth/index.md)からご覧ください。
:::

Omnitron はコントロールプレーン上で人間のオペレーターおよびマシン ID を認証します。[Console アクセス](./access.md)では、Web アプリと CLI で共有される実装済みのアカウント管理フローを解説しています。以下のエンドユーザー ID に関する例はアプリケーション統合パターンであり、Console の追加のログイン方法ではありません。

## 3 つの ID サーフェス {#three-identity-surfaces}

| サーフェス | 信頼元 | 認証フロー |
| ------- | ------------ | --------- |
| ローカル CLI | OS レベルのファイルパーミッション（Unix ソケット `0o600`） | 暗黙の管理者 — JWT 不要 |
| Web アプリ / リモート CLI | `OmnitronAuth.signIn` によって発行された JWT | トークンベースのピア。呼び出しごとに現在の権限を検証 |
| サービス間（クラスター、フリート、同期） | 登録済み SSH 接続経由で到達可能なノード固有の署名シークレット | 認証済みピア上の短命な `service_role` JWT |

エコシステム内のアプリでは、**4 つ目**のサーフェスとして、いずれかのアプリに対して認証を行うエンドユーザーが加わります。推奨されるパターン（本番リファレンスで使用）は次のとおりです。

| ユーザー定義のサーフェス | 信頼元 | 認証フロー |
| ------------ | ------------ | --------- |
| エンドユーザー HTTP / WS 呼び出し | *ユーザー自身の* ID アプリが発行した JWT | ファンアウト内のすべてのアプリが同一の JWT を検証 |

## 3 つの RBAC ロール {#three-rbac-roles}

| ロール | 継承 | 実行可能な操作 |
| ---- | -------- | ---------------- |
| `viewer` | — | 読み取り専用: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer の権限 + ライフサイクル操作: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator の権限 + 任意のコマンド実行、SSH、オートメーション、shutdown / reloadConfig / secrets / setMetricsEnabled |

レプリケーションの取り込みおよびアウトボックスの確認応答（acknowledgement）には、管理者またはサービス権限が必要です。オペレーターは診断情報を確認できますが、永続化の証跡を偽造したり、キューに入れられたレコードを解放したりすることはできません。

メソッドは `VIEWER_ROLES`、`OPERATOR_ROLES`、`ADMIN_ROLES` を通じて明示的なロールリストを宣言します。`@omnitron-dev/access/roles` の共有階層は、アカウント境界およびターミナル境界でのライブプリンシパルチェックもサポートしています。未知のロールには暗黙の権限は一切付与されません。

マスターでの人間用トークンの検証では、PostgreSQL から現在のアカウントロールを読み取ります。古い JWT のロールクレームによって降格されたロールが保持されることはありません。`OmnitronAccess.describe()` は、実行中サービスのデコレーターと Titan 認可ルールから UI カタログを導出します。[失効の動作](./access.md#change-roles-and-revoke-sessions)を参照してください。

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

## ファンアウトアプリ間での共有 JWT {#shared-jwt-across-fan-out-apps}

1 つの ID オーナーがユーザートークンを発行し、各バックエンドはその署名を検証したうえで、オーナーに現在のセッションと権限付与を問い合わせます。署名の有効性だけでは現在の権限は確定しません。人間用およびサービス用の資格情報は発行元の明示的な管理下に置き、署名用の資格情報は信頼境界ごとに分離してください。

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

同梱の[共有セッションプリセット](../titan/modules/shared-session.md)を使用し、アプリケーション所有の `sessionAuthority(sessionId, userId)` アダプターを提供します。オーナーは自身のデータベースを直接読み取り、他のバックエンドは保護された `SessionAuthority` サービスを呼び出します。ブートストラップの配線は 1 つのワークスペースパッケージで共有しつつ、ポリシー定義はブラウザーセーフな Access レイヤーに維持してください。

レジストリ互換モードは `sessionRedis` と `sessionLookup` をサポートしますが、キャッシュエントリを自動的に復元することはありません。キャッシュの復元と失効は、同一のシリアライズプロトコルを共有する必要があります。Redis にヒットしたとしても、より新しいデータベースの失効やパーミッション変更が伝播済みであることの証明にはなりません。

## ポリシーエンジンを重複させないアプリケーション権限管理 {#application-authority-without-duplicate-policy-engines}

次の 3 つの責務を分離して維持してください。

- **Access** は、パーミッションキー、システムロール階層、およびセッションポリシーを評価します。
- **Titan / Titan Auth** は、資格情報を検証し、現在の権限を解決し、呼び出しコンテキストを分離して、トランスポートおよびメソッドのアドミッションを強制します。
- **アプリケーション**は、自身のアカウント、割り当て、およびリソースレコードを所有します。その正規アダプターは一貫したデータベーススナップショットを読み取り、共有述語を使用します。CLI およびブラウザーのコントロールはこの権限を利用します。

再利用可能なアプリケーションパーミッションロールは、権限付与を各アカウントにコピーするのではなく、定義を参照するべきです。システムランクはそのような定義とは切り離してください。カスタムロールの名前変更によってサービス ID や管理階層が作成されてはなりません。該当する権限付与は和集合として統合しますが、該当するセッションポリシーは**すべて**満たす必要があります。割り当てられた定義が欠落している場合は、制限を暗黙に解除するのではなくアクセスを拒否する必要があります。

機密性の高い割り当て変更は、現在のアクター、ターゲット、およびロール定義とともに直列化してください。委任上限（delegation ceiling）を検証し、同じ [Titan データベーストランザクション](../titan/modules/database.mdx)内で監査レコードをコミットします。フォームには編集対象のバージョンまたは割り当てを含め、同時変更が発生した場合に他の管理者の作業を上書きするのではなく競合を返すようにしてください。

リフレッシュトークンのローテーション、セッションの延長、およびアクセストークンの発行も 1 つのトランザクションにまとめます。署名または権限ストアでの障害が発生した場合は、提示されたリフレッシュ資格情報を保持する必要があります。リポジトリは Titan のトランザクションコンテキストに参加し、トランザクション／セーブポイントの動作を Kysera に委譲します。操作の内部で独立したトランザクションを開始してはなりません。互換性キャッシュの更新はコミット後に行い、認可の判断には使用しないでください。

これらはアプリケーション統合の要件です。共有セッションプリセットは、アプリケーションのロール割り当てスキーマ、リフレッシュトークンストア、またはエディターを作成しません。

## 認可アップデートの有効化 {#activate-an-authorization-update}

コントローラー、常駐実行オーナー、およびアプリケーションランタイムは別個のアーティファクトとして扱ってください。バックエンドのハンドオフが成功するとコントローラーは更新されますが、オーナーやアプリケーションによってすでにロードされているコードは置き換わりません。セキュリティロールアウトの完了を宣言する前に、各アーティファクトを確認してください。オーナーの再起動にはアプリケーションのメンテナンスウィンドウが必要です。`handoffSupported` から無停止でオーナーをアップグレードできると推測しないでください。

共有セッション権限の場合は、まず互換性のある追加的（additive）なスキーマ変更を適用し、その後で権限サービス、そのコンシューマー、およびアカウント管理 UI を更新します。権限エンドポイントは明示的に設定してください。同時の Netron クライアントには一意のルーティング ID を付与してください。共有の診断用ラベルは ID ではありません。アーティファクトを起動する前に、そのブートストラップアダプターとアプリケーションが同じ Titan ランタイムを解決していることを確認してください。

`omnitron access show --json` と Console の **Access** を比較する際は、それぞれの ID の違いを考慮してください。オーナー専用のローカルソケットはローカルの管理者権限を付与するのに対し、ブラウザーはサインイン中のアカウントのロールを持ちます。拒否されるメソッドへの直接呼び出しも含めて、実際のトークントランスポート経由で viewer と operator を検証してください。ナビゲーション項目を非表示にするだけではパーミッションチェックになりません。接続中にテストアカウントのロールを変更してセッションの失効を確認し、確認後は一時アカウントとそのセッションを削除してください。

コードのロールバック時には追加された列を保持してください。新しいパーミッション割り当てやセッション制限が一度使用されると、スキーマを読み取れたとしてもそれらを無視する古いアーティファクトは安全なロールバック先にはなりません。復元する前に、データ互換性と認可セマンティクスの両方を確認してください。

## トークンキャッシュ {#token-cache}

共有セッションプリセットおよび Omnitron デーモンは、認証結果のキャッシュを無効にしています。署名の検証は独立してキャッシュできます。Netron は各呼び出しの前に永続的なトークンベースピアを再検証するため、再接続することなくライブのロール変更がメソッドゲートに反映されます。別のアプリケーションが明示的にキャッシュを有効にしている場合でも、有効期限によってキャッシュ結果の寿命は制限されます。

権限ストアの障害は引き続き 503 を返します。古い認可状態での許可は行われません。実行中の操作はアドミッション時に受け取ったコンテキストを保持するため、重要な変更操作ではトランザクションレベルの所有権チェックおよび権限チェックを追加で使用する必要があります。

## `cnf.fp` によるトークンバインディング {#token-binding-via-cnffp}

標準の JWT 認証には 1 つの弱点があります。盗まれた短命トークンであっても、有効期限が切れるまでは機能してしまう点です。**`cnf.fp` は JWT をリフレッシュチェーンにバインドします** — チェーンがローテーションまたは失効されると、有効期限前であっても JWT は即座に無効になります。

仕組みは次のとおりです。

1. ID アプリがリフレッシュトークンを発行し、その ID である `rtid` を記録します。
2. アクセス JWT を発行する際、JWT クレームに `cnf.fp = HMAC(secret, rtid)` を刻印します。
3. 各バックエンドは署名とセッションを検証した後、さらに次の処理を行います。
   a. 正規の権限スナップショットから、セッションの**現在アクティブな**リフレッシュトークン ID を検索します。
   b. `HMAC(secret, currentRtid)` を計算します。
   c. `cnf.fp` が一致しない場合は 401 として拒否します。

その結果、リフレッシュチェーンがローテーションされた場合（ユーザーが別の場所でサインインした場合）や失効された場合（ユーザーがパスワードを変更した場合）、`exp` を待たずに JWT は即座に機能しなくなります。

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC シークレットは慣例的に JWT 署名鍵と同じものが使用されます — つまり、`kid` メカニズムで処理される 1 つのローテーション対象にまとめられます。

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

リフレッシュトークンは**1 回限り**の使用です — `rtid_N` を使用するとそれが無効化され、`rtid_N+1` が生成されます。古いリフレッシュトークンの再利用は、トークン盗難の強い兆候です。

## マルチキー JWT 検証（ダウンタイムなしのローテーション） {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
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

1. 新しい `kid` の下で新しい鍵を追加します。
2. 新しい `kid` での署名を開始します（すべての場所で — 協調デプロイ）。
3. 古い鍵のすべてのトークンが期限切れ（`exp`）になるまで待ちます。
4. `verificationKeys` から古い鍵を削除します。

ダウンタイムも強制サインアウトも発生しません。

## RLS コンテキスト伝播 {#rls-context-propagation}

Netron 認証マネージャーは呼び出しメタデータに `authContext` を設定し、**呼び出しラッパー（invocation wrapper）** がそれを kysera RLS スコープにマッピングすることで、Postgres ポリシーが適切なセッション変数を参照できるようになります。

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

認証済みの呼び出しは、その呼び出しの期間中 RLS コンテキストをインストールします。Kysera RLS プラグインが設定されたリポジトリはそのコンテキストを読み取ります。このラッパーは、認証コンテキストを持たない呼び出しをアプリケーションのパブリックメソッドおよびデータベースポリシーへとそのまま通過させます。

:::note{title="1 つのラッパー、適用される 2 つの場所"}
`transport/http/server.ts` はリクエストごとにこれを適用します。すべてのソケットトランスポート（WebSocket、TCP、Unix）は `remote-peer.ts` を通じてディスパッチされ、`CALL` ブランチで呼び出しごとにこれを適用して同じ形式のメタデータマップを構築するため、HTTP 向けに書かれたラッパーがそのまま動作します。

最近までは HTTP 側の半分しか存在せず、WebSocket 経由で到着した呼び出しは **RLS コンテキストなし**で実行されていました。その挙動はフェイルオープンではなくフェイルクローズ（kysera が `SELECT` に成立しない述語を与え、`UPDATE` / `DELETE` が 1 行も変更しないようにする）であったため、単に空のリアルタイムページとして表面化していました。誤った結果がエラーではなく「データなし」に見えたため、この問題が長期間気づかれずに残っていたのです。
:::

## エンドユーザー RBAC 向けのロール階層パターン {#role-hierarchy-patterns-for-end-user-rbac}

アプリケーション独自のロールシステム（上記のオペレーターロールとは別）については、階層を宣言し、優先順位の処理をライブラリ関数に委ねてください。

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

階層を一元化することで、機能ごとの場当たり的なチェックが不要になります。段階的な可視性（検索結果、プロフィール表示）や段階的なモデレーション（誰が誰を BAN できるか）も、これらのプリミティブから構成できます。

## 匿名およびサービス間エンドポイント {#anonymous-and-service-to-service-endpoints}

メソッドごとに3つの認証パターンがあります：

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

マスターからノードへの通信パスは `cluster/mesh-link.ts` と `cluster/slave-connector.ts` に実装されています。ノードの登録済み SSH 接続を使用してそのノードの署名シークレットを取得し、issuer を `omnitron`、ロールを `service_role` とする HS256 JWT（デフォルトの有効期間は5分）を発行して、永続ピアを認証します。各 RPC はその ID を明示的に許可する必要があります。`CONTROL_PLANE_ROLES` と `CONTROL_PLANE_READ_ROLES` により、この区別を再利用できるようになっています。

マシン ID は人間ユーザーのロール階層の外にあります。アカウント管理権限や対話型 SSH 権限は付与されません。`service_role` を持つ人間用アカウントを作成したり、Console セッションをマシンの認証情報として再利用したり、ロールのランクからマシンアクセス権を推測したりしないでください。

## API キーパターン（ヘッドレス連携向け） {#api-key-pattern-for-headless-integrations}

対話型サインインを経由すべきでない CI エージェント、パートナー連携、またはスクリプトクライアント向けには次のようにします：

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

次に、認証マネージャーで JWT または API キーのいずれかを受け入れます：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API キーには、JWT ロールよりも範囲の狭い独自のスコープリストが紐づいています。そのため、キーが漏洩しても許可された操作のみにアクセスが制限されます。

## TOTP / WebAuthn 第2要素認証 {#totp--webauthn-second-factor}

人間ユーザー（特に管理者）に対しては、サインイン時に第2要素を要求します：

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

WebAuthn やパスキーはより強力ですが、フローの構成は同じです。

現在、Console には MFA の登録フローも検証フローもありません。保存されている `totpEnabled` / `pgpEnabled` フィールドは MFA を実装するものではありません。`requiresMfa` も強制適用される Titan RPC オプションではありません。将来的な第2要素認証ゲートは、UI で案内できるようになる前に、サーバー側で証明を検証し、現在のセッションにバインドし、共通の認可パスで強制適用する必要があります。

## インストールオーナーとしてのペアリング済みアカウントの復旧 {#installation-owner-recovery}

*プロトコル v1（Omnitron 0.4.17 以降）。* 事前登録された1名のインストールオーナーは、アプリケーションへのアクセス権を失った後に、対応アプリケーション内のペアリング済みアカウントのパスワードを再設定できます。通常のパスワード変更とは異なり、デーモンのロールやローカル Unix ソケットだけではこの本人性を証明できません。

### インストールのコミッショニング {#commissioning-owner-recovery}

1. **オーナーパスキーの作成：** Console の HTTPS オリジン上で `/auth/owner-recovery/enroll` を開き、ユーザー検証付きの ES256 パスキーを作成して `id`、`publicKey`（SPKI PEM）、および `userHandle` をエクスポートします。オフラインの Ed25519 コミッショニング鍵はプロビジョニングホストに保管してください。
2. **マニフェストへのオフライン署名：** 不変のインストール ID・オーナー ID・サブジェクト ID、正の世代番号、正確な HTTPS オリジン、コントローラーと受信者の公開鍵、エクスポートしたパスキー記述子、および `enrollmentTokenHash`（オーナーへ個別に手渡したランダムな 32 バイト base64url 登録トークンの小文字 SHA-256 ハッシュ）を設定します：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **独立したデュアルストアのプロビジョニング：** 独立したバックアップ／復元ポリシーを持つ別々の `0700` ディレクトリ内に、デーモンが所有する2つの空の `0600` 通常ファイル（`databasePath` と `continuityPath`）を作成します。SQLite は両ファイルにまたがるロールバック・スーパージャーナルを使用し、片方のストアのみのスナップショットロールバックを検出します。
4. **コントローラーの設定：** `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath`、`commission`（署名済みマニフェスト）を含む、デーモン所有の `0600` オーソリティ JSON を作成し、マスターの `~/.omnitron/config.json` に `ownerRecovery.authorityFile` を設定します。スレーブはオーソリティサービスを公開しません。
5. **サインイン中のペアリング：** オーナーはアクティブなアプリケーションセッションからペアリングを開始し、Console で登録トークンを送信してパスキーを検証します。`OmnitronOwnerRecovery.enroll` は **8つの使い捨て 128 ビットオフライン復旧コード** を1度だけ返します。認証器とは別の場所に保管してください。オーソリティは保留中の審査を `64` 件までに制限し、オフラインコードの試行回数を 5 分間に `8` 回までに制限しています。

### 5段階のランタイム復旧プロトコル {#owner-recovery-runtime-protocol}

1. **開始（Begin）：** アプリケーションのバックエンドが認証済み Netron 経由で `OmnitronOwnerRecovery@1.0.0.begin` を呼び出し、インテントダイジェストと 5 分間の期限を、有効期限付きのプライベートブラウザーセッションにバインドします。
2. **承認（Approve）：** コントローラーの登録済み HTTPS オリジン（`/auth/owner-recovery`）上で、オーナーが WebAuthn アサーションを検証し、1つのオフラインコードを `approve` に送信して、コードの消費とサブジェクトロックの取得をアトミックに行います。
3. **復帰（Return）：** コントローラーは短命で使い捨ての継続トークンを証明を行ったブラウザーにのみ発行し、ブラウザーは同一ブラウザーセッション検証とともにアプリケーションの登録済み HTTPS コールバックへ POST バックします。
4. **取得と適用（Claim & apply）：** オーナーがアプリケーションオリジン上で新しいパスワードを入力すると、アプリケーションは `claim` を呼び出してドメイン分離されたグラントを取得し、`ApplicationOwnerRecovery@1.replaceOwnPassword` を実行して、パスワード検証子の更新、セッション失効エポックの進行、署名付きレシートの書き込みを1つのトランザクションで行います。
5. **確認応答／調整（Acknowledge / reconcile）：** アプリケーションは署名付きレシートを `OmnitronOwnerRecovery.acknowledge` に送信します。`claim` 後に応答が失われた場合、`OmnitronOwnerRecovery.status` および `cancel` は署名付きの `receipt-query` / `fence` 認可を返し、アプリケーションは自身の `ApplicationOwnerRecovery@1` サービスに対してそれらを実行します（`cancel` は未取得の操作のみを終了し、再試行しても操作 ID のみから認可を再発行することはできません）。

[アプリケーション連携](../titan/modules/auth.mdx#owner-recovery-protocol) · [コミッショニングおよび復旧プロトコル](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket での認証 {#auth-in-websockets}

WebSocket 認証は **アップグレードリクエスト時のみ** 検証されます：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

アップグレード後、Netron は認証情報を内部で非公開に保持し、各呼び出しの前にその権限を再検証します。変更されたロールはメソッドゲートに反映され、失効または期限切れの認証情報は拒否されます。認証情報がシリアライズされたコンテキストに公開されることはありません。

ソケット接続中のトークンローテーションについては、クライアントが `token.expiring-soon` プッシュを受信し、HTTP 経由でトークンを更新して WebSocket を再接続します。アプリケーションは明示的に有効化された認証タスクを使用することもできます。HTTP Cookie のみを使用するアプリケーションでは、既存の更新フローを維持してください。

## プライベートランタイムストレージ {#private-runtime-storage}

POSIX システムでは、ランタイムディレクトリは `0700` に、状態・バックアップ・ジャーナルファイルは `0600` に制限（シールド）されます。この処理では、末尾のシンボリックリンクをたどらずに対象を開き、ファイル種別と所有者を確認し、開いたファイルに対してパーミッションを変更して結果を検証します。共有されたハードリンクファイルや不適合な所有者は拒否されます。パーミッション変更の失敗は操作の失敗として扱われ、安全でないバックアップの成功とはみなされません。

メインファイルは存在している必要があります。オプションの SQLite `-wal`/`-shm` 付随ファイルが見つからない場合は許容されますが、その他のアクセスエラーはそのまま伝播します。プライベートランタイムファイルの代替としてシンボリックリンクを使用しないでください。これらのチェックは POSIX 固有のものであり、Windows 環境でのデプロイでは同等の所有者専用 ACL ポリシーが必要です。また、これらは書き込み可能な親ディレクトリを特権ローカルプロセスに対するサンドボックスに変えるものではありません。

## 監査ログ {#audit-logging}

デーモンは `AuditService` を通じてコントロールプレーンのイベントを保存します。現在のワイヤフィールドは `action`、`resourceType`、`resourceId`、`details` であり、アクターの ID はリクエストコンテキストから取得されます。イベントは Console の **Audit** ページまたは `omnitron audit` から参照できます。

アカウント作成、ロール変更、セッション失効では、変更処理と同一の PostgreSQL トランザクション内で監査レコードが書き込まれます。監査の書き込みに失敗すると変更もロールバックされます。対話型 SSH では、ホスト信頼設定の変更やセッション開始の前に監査の書き込みが成功している必要があり、ライフサイクル完了の記録はベストエフォートで行われます。従来の運用パスの多くは、可用性を維持するために引き続きベストエフォートの監査を使用しています。これらの保証レベルは異なるため、すべてに適用される普遍的なフェイルクローズド監査ポリシーとして扱わないでください。

トークン、パスワード、SSH 鍵、コマンド、ターミナルのトランスクリプトは、新しいアカウントおよびターミナルの監査詳細から除外されます。データベース上の記録は改ざん検知可能な外部アーカイブではないため、その特性が必要なデプロイでは個別に管理された監査シンクを用意する必要があります。

## アンチパターン {#anti-patterns}

- **RPC サーフェスよりも弱い認証チェックをカスタム HTTP ルートに実装すること。** 両方のパスから常に同じアクセス述語（`assertAccess`、`requireRole`）を呼び出してください。
- **URL にトークンを含めること。** プロキシログ、ブラウザー履歴、Referer ヘッダーに残ってしまいます。常に `Authorization: Bearer` を使用してください。
- **重要度の高い操作で `cnf.fp` を使用しないこと。** 読み取り API には 15 分の JWT で十分ですが、破壊的な操作ではローテーション時に即座に無効化できるようトークンバインディングを優先してください。
- **「内部」サービスで RLS をスキップすること。** 内部呼び出し元も独自の AuthContext を保持しています。ID 管理アプリケーション自身のクエリであっても、多層防御として RLS を適用する利点があります。
- **スコープのない API キー。** スコープのない API キーは、事実上の全権限を持つ認証情報と同じです。必ずスコープリストを必須にしてください。
- **すべてを1つのキーで賄うこと。** ローテーションや失効をきめ細かく行えるよう、連携ごとにキーを分けてください。
- **トークンをログに出力すること。** デバッグレベルであっても、ログに JWT が含まれると、ログにアクセスできる誰もがユーザーになりすますことができてしまいます。失敗時は `kid` + `code` のみをログに記録し、トークン全体は絶対に出力しないでください。
- **状態を変更するエンドポイントで `allowAnonymous: true` を設定すること。** 明示的に制限してください。読み取り専用の自動検出であれば問題ありませんが、状態を書き込む操作にはすべて認証を必須にする必要があります。

## 関連項目 {#see-also}

- [デーモン / 認証フロー](./daemon.md#auth-flow) — デーモン自身の認証
- [Console アクセス](./access.md) — アカウント管理と有効権限
- [SSH ワークスペース](./terminal.md) — ピン留めされたターミナルと所有権
- [サービスリファレンス](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` およびターミナルメソッド
- [ベストプラクティス / 共有認証](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT モジュールリファレンス
- [`titan-database`](../titan/modules/database.mdx) — RLS プラグイン
