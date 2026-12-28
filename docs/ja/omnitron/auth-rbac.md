---
sidebar_position: 14
id: "ja/omnitron/auth-rbac"
slug: "/ja/docs/omnitron/auth-rbac"
title: "認証と RBAC"
description: "認証、セッション、JWT、RBAC ロール、RLS コンテキスト伝播。"
locale: "ja"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "1f84eb822b5eb50e"
---

# 認証と RBAC {#auth-rbac}

:::info
このページでは、**オペレーター向け**の認証サーフェス（CLI、Web アプリ、MCP、サービス間通信）を扱います。フレームワークに依存しない認可プリミティブ（パーミッション構文、ユーザーごとのオーバーライド、ABAC 条件、RLS ブリッジ、監査証跡）については、[認証と認可](../auth/index.md)から始めてください。
:::

Omnitron はコントロールプレーン上で人間のオペレーターおよびマシン ID を認証します。Web アプリと CLI で共有される実装済みのアカウント管理フローについては、[Console アクセス](./access.md)で説明しています。以下のエンドユーザー ID に関する例はアプリケーション統合パターンであり、Console の追加のログイン方法ではありません。

## 3 つの ID サーフェス {#three-identity-surfaces}

| サーフェス | 信頼ソース | 認証フロー |
| ---------- | ---------- | ---------- |
| ローカル CLI | OS レベルのファイルパーミッション（Unix ソケット `0o600`） | 暗黙の admin — JWT は不要 |
| Web アプリ / リモート CLI | `OmnitronAuth.signIn` によって発行された JWT | トークンベースのピア。呼び出しごとに現在の権限をチェック |
| サービス間通信（cluster、fleet、sync） | 登録済み SSH 接続経由で到達するノード固有の署名シークレット | 認証済みピア上の短寿命 `service_role` JWT |

エコシステム内のアプリには **4 つ目** のサーフェス、すなわちアプリの 1 つに対して認証を行うエンドユーザーが加わります。推奨パターン（本番リファレンスで使用されているもの）は次のとおりです。

| お客様のサーフェス | 信頼ソース | 認証フロー |
| ------------------ | ---------- | ---------- |
| エンドユーザーの HTTP / WS 呼び出し | *お客様自身の* ID アプリによって発行された JWT | ファンアウト内のすべてのアプリで検証される同一の JWT |

## 3 つの RBAC ロール {#three-rbac-roles}

| ロール | 継承 | 実行可能な操作 |
| ------ | ---- | -------------- |
| `viewer` | — | 読み取り専用: 一覧表示 / 検査 / ステータス / メトリクス / ヘルス / ログ |
| `operator` | `viewer` | viewer の権限 + ライフサイクル操作: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | operator の権限 + 任意の実行、SSH、自動化、shutdown / reloadConfig / secrets / setMetricsEnabled |

レプリケーションの取り込みとアウトボックスの確認応答（acknowledgement）には、管理者またはサービス権限が必要です。オペレーターは診断情報を検査できますが、永続化の証拠を偽造したり、キューに入れられたレコードを解放したりすることはできません。

メソッドは `VIEWER_ROLES`、`OPERATOR_ROLES`、`ADMIN_ROLES` を通じて明示的なロールリストを宣言します。`@omnitron-dev/access/roles` にある共有階層は、アカウントおよびターミナル境界でのライブプリンシパルチェックもサポートしています。不明なロールには暗黙の付与は一切与えられません。

マスター上での人間用トークンの検証は、PostgreSQL から現在のアカウントロールを読み取ります。古い JWT のロールクレームによって降格前のロールを維持することはできません。`OmnitronAccess.describe()` は、実行中のサービスのデコレーターと Titan の認可ルールから UI カタログを導出します。[失効の挙動](./access.md#change-roles-and-revoke-sessions)を参照してください。

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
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

1 つの ID オーナーがユーザートークンを発行し、各バックエンドはその署名を検証したうえで、現在のセッションと付与権限をオーナーに問い合わせます。署名の有効性だけでは現在の権限は確立されません。人間用およびサービス用の資格情報は明示的な発行者の管理下に置き、信頼境界ごとに署名資格情報を分離してください。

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

## 共有認証ファクトリパターン {#shared-auth-factory-pattern}

同梱されている [shared-session プリセット](../titan/modules/shared-session.md)を使用し、アプリケーション所有の `sessionAuthority(sessionId, userId)` アダプターを提供してください。オーナーは自身のデータベースを直接読み取り、他のバックエンドは保護された `SessionAuthority` サービスを呼び出します。ポリシー定義はブラウザセーフな Access レイヤーに保持したまま、ブートストラップの配線は 1 つのワークスペースパッケージで共有してください。

レジストリ互換モードは `sessionRedis` と `sessionLookup` をサポートしていますが、キャッシュエントリを自動的に復元することはありません。キャッシュの復元と失効は、同一のシリアライズプロトコルを共有する必要があります。Redis でのキャッシュヒットは、データベース上のより新しい失効やパーミッション編集が伝播済みであることを証明するものではありません。

## ポリシーエンジンを重複させないアプリケーション権限 {#application-authority-without-duplicate-policy-engines}

次の 3 つの責務を分離して保ってください。

- **Access** はパーミッションキー、システムロール階層、セッションポリシーを評価します。
- **Titan / Titan Auth** は資格情報を検証し、現在の権限を解決し、呼び出しコンテキストを分離し、トランスポートおよびメソッドのアドミッションを強制します。
- **アプリケーション**は自身のアカウント、割り当て、およびリソースレコードを所有します。その正規アダプターは一貫したデータベーススナップショットを読み取り、共有述語を使用します。CLI およびブラウザのコントロールはこの権限を利用します。

再利用可能なアプリケーションのパーミッションロールは、その付与権限をすべてのアカウントにコピーするのではなく、定義を参照するようにしてください。システムランクはそのような定義から分離してください。カスタムロールの名前を変更したことでサービス ID や管理階層が作成されてはなりません。適用可能な付与権限は和集合を取りますが、適用可能なセッションポリシーは**すべて**満たす必要があります。割り当てられた定義が見つからない場合は、制限を暗黙的に解除するのではなくアクセスを拒否しなければなりません。

機密性の高い割り当て変更は、現在のアクター、対象、およびロール定義と合わせて直列化してください。委任上限を検証し、同じ [Titan データベーストランザクション](../titan/modules/database.mdx)内で監査レコードをコミットしてください。フォームには編集対象のバージョンまたは割り当て情報を含め、並行変更が発生した際に別の管理者の作業を上書きするのではなく競合を返すようにしてください。

リフレッシュトークンのローテーション、セッションの延長、およびアクセストークンの発行も 1 つのトランザクションに含める必要があります。署名または権限ストアの障害が発生した場合は、提示されたリフレッシュ資格情報を保持しなければなりません。リポジトリは Titan のトランザクションコンテキスト（トランザクションやセーブポイントの挙動を Kysera に委譲します）に参加するため、操作の内部で独立したトランザクションを開始してはなりません。互換性キャッシュはコミット後に更新し、認可の判断には使用しないでください。

これらはアプリケーション統合の要件です。shared-session プリセットは、アプリケーションのロール割り当てスキーマ、リフレッシュトークンストア、またはエディタを作成しません。

## 認可の更新を有効化する {#activate-an-authorization-update}

コントローラー、常駐の実行オーナー、およびアプリケーションランタイムは別個のアーティファクトとして扱ってください。バックエンドのハンドオフが成功するとコントローラーは更新されますが、オーナーやアプリケーションによってすでにロードされているコードは置き換わりません。セキュリティロールアウトの完了を宣言する前に、各アーティファクトを検査してください。オーナーの再起動にはアプリケーションのメンテナンスウィンドウが必要です。`handoffSupported` から無停止のオーナーアップグレードが可能であると推測しないでください。

共有セッション権限の場合は、まず互換性のある追加のスキーマ変更を適用し、その後に権限サービス、そのコンシューマー、およびアカウント管理 UI を更新してください。権限エンドポイントは明示的に設定してください。同時の Netron クライアントには一意のルーティング ID を与えてください。共有の診断ラベルは ID ではありません。アーティファクトを起動する前に、そのブートストラップアダプターとアプリケーションが同じ Titan ランタイムを解決することを確認してください。

`omnitron access show --json` の出力を Console の **Access** と比較する際は、それぞれの ID の違いを考慮してください。オーナー専用のローカルソケットはローカルの管理者権限を付与しますが、ブラウザはサインイン済みアカウントのロールを持ちます。実際のトークントランスポートを通じて viewer と operator を検証し、拒否されるメソッドへの直接呼び出しも含めて確認してください。ナビゲーション項目を非表示にするだけではパーミッションチェックにはなりません。接続中にテストアカウントのロールを変更してセッション失効を検証し、確認後は一時アカウントとそのセッションを削除してください。

コードのロールバック中も追加されたカラムは保持してください。新しいパーミッション割り当てやセッション制限が一度使用されると、それらを無視する古いアーティファクトは、スキーマを読み取れたとしても安全なロールバック先にはなりません。復元する前に、データの互換性と認可セマンティクスの両方を確認してください。

## トークンキャッシュ {#token-cache}

shared-session プリセットと Omnitron デーモンでは、認証結果のキャッシュが無効化されています。署名検証は独立してキャッシュできます。Netron は各呼び出しの前に永続的なトークンベースのピアを再検証するため、ライブでのロール変更は再接続なしにメソッドゲートへ到達します。また、別のアプリケーションが明示的にキャッシュを有効にしている場合でも、有効期限によってキャッシュ結果の寿命が制限されます。

権限ストアの障害は引き続き 503 を返します。古い認可情報をそのまま許可することはありません。処理中の操作は受け入れ時のコンテキストを保持するため、重要な変更処理ではさらにトランザクションレベルの所有権および権限チェックを使用する必要があります。

## `cnf.fp` によるトークンバインディング {#token-binding-via-cnffp}

標準的な JWT 認証には 1 つの弱点があります。盗まれた短寿命トークンは有効期限が切れるまで機能し続けるという点です。**`cnf.fp` は JWT をリフレッシュチェーンにバインドします** — チェーンがローテーションまたは失効すると、JWT は有効期限前であっても即座に無効になります。

仕組みは次のとおりです。

1. ID アプリがリフレッシュトークンを発行し、その ID `rtid` を記録します。
2. アクセス JWT を発行する際、`cnf.fp = HMAC(secret, rtid)` を JWT クレームに刻印します。
3. すべてのバックエンドは、署名とセッションを検証した後に次の処理も行います。
   a. 正規の権限スナップショットから、そのセッションの**現在アクティブな**リフレッシュトークン ID を検索します。
   b. `HMAC(secret, currentRtid)` を計算します。
   c. `cnf.fp` が一致しない場合は 401 として拒否します。

その結果、リフレッシュチェーンがローテーションされた場合（ユーザーが別の場所でサインインしたなど）や失効した場合（ユーザーがパスワードを変更したなど）、`exp` を待つことなく JWT は即座に機能しなくなります。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

慣例として、HMAC シークレットは JWT 署名キーと同じものを使用します。これにより、`kid` メカニズムで扱われる単一のローテーションサーフェスとなります。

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

リフレッシュトークンは **1 回限り使用（one-use）** です。`rtid_N` を使用するとそれは無効化され、`rtid_N+1` が生成されます。古いリフレッシュトークンの再利用は、トークン盗難の強い兆候となります。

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

発行時には JWT ヘッダーに `kid: 'k2025-04'` を設定します。検証側は `kid` に基づいて一致するキーを選択します。ローテーションは次の手順で行います。

1. 新しい `kid` の下に新しいキーを追加します。
2. 新しい `kid` での署名を開始します（全体での協調デプロイ）。
3. 古いキーのトークンがすべて期限切れ（`exp`）になるまで待ちます。
4. `verificationKeys` から古いキーを削除します。

ダウンタイムも強制サインアウトも発生しません。

## RLS コンテキスト伝播 {#rls-context-propagation}

Netron 認証マネージャーは呼び出しメタデータに `authContext` を格納し、**呼び出しラッパー**がそれを kysera の RLS スコープにマッピングすることで、Postgres ポリシーが適切なセッション変数を参照できるようになります。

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

認証済みの呼び出しでは、その呼び出しの間 RLS コンテキストが設定されます。Kysera RLS プラグインで構成されたリポジトリはそのコンテキストを読み取ります。このラッパーは、認証コンテキストを持たない呼び出しをアプリケーションのパブリックメソッドおよびデータベースポリシーへそのまま通過させます。

:::note{title="1 つのラッパー、適用される 2 つの箇所"}
`transport/http/server.ts` はリクエストごとにこれを適用します。すべてのソケットトランスポート（WebSocket、TCP、Unix）は `remote-peer.ts` を通じてディスパッチされ、`CALL` ブランチで呼び出しごとにこれを適用して同じ形状のメタデータマップを構築するため、HTTP 向けに書かれたラッパーがそのまま変更なしで動作します。

最近まで HTTP 側の半分しか存在せず、WebSocket 経由で到着した呼び出しは **RLS コンテキストなし**で実行されていました。これはフェイルオープンではなくフェイルクローズで動作しました（kysera は `SELECT` に成立不可能な述語を与え、`UPDATE` / `DELETE` には 1 行も変更させません）。そのため、エラーではなく単に空のリアルタイムページとして表面化し、誤った結果が「データなし」に見えたため長らく気づかれずにいました。
:::

## エンドユーザー RBAC 向けのロール階層パターン {#role-hierarchy-patterns-for-end-user-rbac}

アプリケーション独自のロールシステム（上記のオペレーターロールとは別のもの）については、階層を宣言してライブラリ関数に優先順位の処理を任せてください。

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

一元化された階層により、機能ごとのアドホックなチェックが不要になります。階層的な可視性（検索結果、プロフィール閲覧）や階層的なモデレーション（誰が誰を BAN できるか）は、これらのプリミティブから構成できます。

## 匿名およびサービス間エンドポイント {#anonymous-and-service-to-service-endpoints}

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

マスターからノードへの経路は `cluster/mesh-link.ts` と `cluster/slave-connector.ts` に実装されています。ノードの登録済み SSH 接続を使用してそのノードの署名シークレットを取得し、発行者 `omnitron` とロール `service_role` を持つ HS256 JWT（デフォルト有効期間は 5 分）を発行して、永続ピアを認証します。各 RPC はそのアイデンティティを明示的に許可する必要があります。`CONTROL_PLANE_ROLES` と `CONTROL_PLANE_READ_ROLES` により、この区別を再利用可能にしています。

マシンアイデンティティは人間のロール階層の外側にあります。これによりアカウント管理や対話型 SSH の権限が付与されることはありません。`service_role` を持つ人間用アカウントを作成したり、Console セッションをマシン資格情報として再利用したり、ロールランクからマシンアクセス権を推測したりしないでください。

## API キーパターン（ヘッドレス連携向け） {#api-key-pattern-for-headless-integrations}

対話型サインインを経由すべきでない CI エージェント、パートナー連携、またはスクリプトクライアント向けには次のようにします。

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

次に、認証マネージャーで JWT または API キーのいずれかを受け入れます。

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API キーは JWT ロールよりも狭い独自のスコープリストを保持するため、キーが漏洩しても、付与された範囲のアクセスのみに限定されます。

## TOTP / WebAuthn 第 2 要素 {#totp--webauthn-second-factor}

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

WebAuthn / パスキーはより強力ですが、フローの形は同じです。

Console には現在、MFA の登録フローも検証フローもありません。保存されている `totpEnabled` / `pgpEnabled` フィールドは MFA を実装するものではありません。`requiresMfa` は強制される Titan RPC オプションではありません。将来的な第 2 要素ゲートは、UI で案内できるようになる前に、サーバー側で証明を検証し、現在のセッションにバインドし、共有の認可パスで強制する必要があります。

## インストール所有者としてペアリング済みアカウントを復旧する {#installation-owner-recovery}

*プロトコル v1（Omnitron 0.4.17 以降）。* 事前登録済みの 1 人のインストール所有者は、対象アプリケーションへのアクセスを失った後に、ペアリング済みアカウントのパスワードを置き換えることができます。通常のパスワード変更とは異なり、デーモンロールやローカル Unix ソケットだけではこのアイデンティティを確立できません。

### インストールのコミッショニング {#commissioning-owner-recovery}

1. **所有者パスキーの作成:** Console の HTTPS オリジン上の `/auth/owner-recovery/enroll` を開いてユーザー検証付きの ES256 パスキーを作成し、`id`、`publicKey`（SPKI PEM）、および `userHandle` をエクスポートします。オフラインの Ed25519 コミッショニングキーはプロビジョニングホストに保管します。
2. **マニフェストのオフライン署名:** 不変のインストール／所有者／サブジェクト ID、正の世代番号、正確な HTTPS オリジン、コントローラーおよび受信者の公開鍵、エクスポートしたパスキー記述子、および `enrollmentTokenHash`（所有者に非公開で渡したランダムな 32 バイト base64url 登録トークンの小文字 SHA-256）を設定します。

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **独立したデュアルストアのプロビジョニング:** 独立したバックアップ／リストアポリシーを持つ別々の `0700` ディレクトリ内に、デーモン所有の空の `0600` 通常ファイルを 2 つ（`databasePath` と `continuityPath`）作成します。SQLite は両ファイルにまたがるロールバックスーパージャーナルを使用して、単一ストアのスナップショットロールバックを検出します。
4. **コントローラーの設定:** `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath`、および `commission`（署名済みマニフェスト）を含むデーモン所有の `0600` オーソリティ JSON を作成し、マスターの `~/.omnitron/config.json` に `ownerRecovery.authorityFile` を設定します。スレーブはオーソリティサービスを公開しません。
5. **サインイン中にペアリング:** 所有者はアクティブなアプリケーションセッションからペアリングを開始し、Console で登録トークンを送信してパスキーを検証します。`OmnitronOwnerRecovery.enroll` は **8 個の使い捨て 128 ビットオフライン復旧コード** を 1 度だけ返します — 認証器とは別に保管してください。オーソリティは保留中のレビュー数を `64` に制限し、オフラインコードの試行回数を 5 分あたり `8` 回に制限します。

### 5 ステップのランタイム復旧プロトコル {#owner-recovery-runtime-protocol}

1. **開始（Begin）:** アプリケーションバックエンドが認証済み Netron 経由で `OmnitronOwnerRecovery@1.0.0.begin` を呼び出し、インテントダイジェストと 5 分間の期限を、有効期限付きのプライベートブラウザーセッションにバインドします。
2. **承認（Approve）:** コントローラーの登録済み HTTPS オリジン（`/auth/owner-recovery`）で、所有者が WebAuthn アサーションを検証し、1 つのオフラインコードを `approve` に送信して、コードをアトミックに消費しサブジェクトロックを取得します。
3. **返却（Return）:** コントローラーは短命で使い捨ての継続トークンを証明を行ったブラウザーにのみ発行し、そのブラウザーが同一ブラウザーセッションチェックを伴ってアプリケーションの登録済み HTTPS コールバックへ POST バックします。
4. **請求と適用（Claim & apply）:** 所有者がアプリケーションオリジンで新しいパスワードを入力します。アプリケーションは `claim` を呼び出してドメイン分離されたグラントを取得し、`ApplicationOwnerRecovery@1.replaceOwnPassword` を実行して、パスワード検証子の更新、セッション失効エポックの進行、および署名済みレシートの書き込みを 1 つのトランザクションで行います。
5. **確認応答／調整（Acknowledge / reconcile）:** アプリケーションは署名済みレシートを `acknowledge` に配信します。`claim` 後に応答が失われた場合、レプリカは `status`、`receipt`、`fence` を介して調整します（`cancel` は未請求の操作のみを閉じます。再試行によって操作 ID のみから権限を再発行することはできません）。

[アプリケーション連携](../titan/modules/auth.mdx#owner-recovery-protocol) · [コミッショニングおよび復旧プロトコル](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket における認証 {#auth-in-websockets}

WS 認証は **アップグレードリクエスト** のみで検証されます。

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

アップグレード後、Netron は資格情報を非公開で保持し、各呼び出しの前にその権限を再検証します。変更されたロールはメソッドゲートに反映され、失効または期限切れの資格情報は拒否されます。認証資格情報がシリアライズされたコンテキストに公開されることはありません。

ソケットが開いている間のトークンローテーションでは、クライアントは `token.expiring-soon` プッシュを受信し、HTTP 経由でトークンを更新して WS に再接続します。アプリケーションは明示的に有効化された認証タスクを使用することもできます。HTTP Cookie のみを使用するアプリケーションは、既存の更新フローを維持してください。

## プライベートランタイムストレージ {#private-runtime-storage}

POSIX システムでは、ランタイムディレクトリは `0700` に、状態ファイル、バックアップファイル、ジャーナルファイルは `0600` にシールされます。シーリングでは、末尾のシンボリックリンクをたどらずに対象を開き、種類と所有者を確認し、その開かれたファイルに対してパーミッションを変更して結果を検証します。共有されたハードリンクファイルや不整合な所有者は拒否されます。パーミッション変更の失敗は操作の失敗として扱われ、安全でないバックアップが成功扱いになることはありません。

メインファイルは存在する必要があります。オプションの SQLite `-wal`/`-shm` 付随ファイルが存在しないことは許容されますが、その他のアクセスエラーは伝播します。プライベートランタイムファイルの代わりにシンボリックリンクを使用しないでください。これらのチェックは POSIX 固有であり、Windows デプロイでは同等の所有者専用 ACL ポリシーが必要です。これらは、書き込み可能な親ディレクトリを特権ローカルプロセスに対するサンドボックスに変えるものではありません。

## 監査ログ {#audit-logging}

デーモンは `AuditService` を通じてコントロールプレーンのイベントを保存します。現在のワイヤフィールドは `action`、`resourceType`、`resourceId`、`details` であり、アクターのアイデンティティはリクエストコンテキストから取得されます。イベントの読み取りは Console の **Audit** ページまたは `omnitron audit` から行います。

アカウント作成、ロール変更、セッション失効は、変更と同じ PostgreSQL トランザクション内で監査行を書き込みます。監査の失敗によりこれらはロールバックされます。対話型 SSH では、ホストの信頼変更やセッション開始の前に監査書き込みの成功が必要ですが、ライフサイクル完了の記録はベストエフォートです。多くの古い運用パスは、可用性を維持するために依然としてベストエフォートの監査を使用しています。これらの保証レベルは異なるため、普遍的なフェイルクローズ監査ポリシーとして扱わないでください。

トークン、パスワード、SSH 鍵、コマンド、およびターミナルのトランスクリプトは、新しいアカウント／ターミナルの監査詳細から除外されます。データベースの証跡は改ざん検知可能な外部アーカイブではないため、その特性が必要なデプロイでは別途管理された監査シンクが必要です。

## アンチパターン {#anti-patterns}

- **RPC サーフェスより弱いカスタム HTTP ルートの認証チェック。** 両方のパスから常に同じアクセス述語（`assertAccess`、`requireRole`）を呼び出してください。
- **URL 内のトークン。** プロキシログ、ブラウザー履歴、Referer ヘッダーに残ります。常に `Authorization: Bearer` を使用してください。
- **重要度の高い操作での `cnf.fp` 欠如。** 読み取り API には 15 分の JWT で十分ですが、破壊的な操作ではローテーション時に即座に無効化できるようトークンバインディングを優先してください。
- **「内部」サービスに対する RLS のスキップ。** 内部呼び出し元も独自の AuthContext を保持しているため、アイデンティティアプリ自身のクエリであっても多層防御として RLS の恩恵を受けます。
- **スコープのない API キー。** スコープのない API キーは、実質的に全権限を持つ資格情報と同じです。常にスコープリストを必須にしてください。
- **すべてを 1 つのキーで共有すること。** ローテーションや失効をきめ細かく行えるよう、連携ごとにキーを分離してください。
- **トークンのログ出力。** デバッグレベルであっても、ログに JWT が出力されるとログにアクセスできる誰もがユーザーになりすませます。失敗時は `kid` と `code` のみを記録し、トークン全体は決して記録しないでください。
- **変更系エンドポイントでの `allowAnonymous: true`。** 明示的に設計してください。読み取り専用の自動検出は問題ありませんが、状態を書き込む操作にはすべて認証を要求すべきです。

## 関連項目 {#see-also}

- [デーモン / 認証フロー](./daemon.md#auth-flow) — デーモン自身の認証
- [Console アクセス](./access.md) — アカウント管理と有効なパーミッション
- [SSH ワークスペース](./terminal.md) — ピン留めターミナルと所有権
- [サービスリファレンス](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess`、およびターミナルメソッド
- [ベストプラクティス / 共有認証](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT モジュールリファレンス
- [`titan-database`](../titan/modules/database.mdx) — RLS プラグイン
