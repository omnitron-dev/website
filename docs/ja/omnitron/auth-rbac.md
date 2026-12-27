---
sidebar_position: 14
id: "ja/omnitron/auth-rbac"
slug: "/ja/docs/omnitron/auth-rbac"
title: "認証と RBAC"
description: "認証、セッション、JWT、RBAC ロール、RLS コンテキスト伝播について解説します。"
locale: "ja"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9c26c97a05c68721"
---

# 認証と RBAC {#auth-rbac}

:::info
このページでは**オペレーター向け**の認証サーフェス（CLI、Web アプリ、MCP、サービス間通信）を扱います。フレームワーク非依存の認可プリミティブ（パーミッション文法、ユーザー単位のオーバーライド、ABAC 条件、RLS ブリッジ、監査証跡）については、[認証と認可](../auth/index.md)からご覧ください。
:::

Omnitron はコントロールプレーン上で人間のオペレーターとマシンアイデンティティを認証します。Web アプリと CLI で共有される実装済みのアカウント管理フローについては、[Console アクセス](./access.md)を参照してください。以下のエンドユーザーアイデンティティに関する例はアプリケーション統合パターンであり、Console の追加ログイン方式ではありません。

## 3 つのアイデンティティサーフェス {#three-identity-surfaces}

| サーフェス | 信頼ソース | 認証フロー |
| ------- | ------------ | --------- |
| ローカル CLI | OS レベルのファイルパーミッション（Unix ソケット `0o600`） | 暗黙的な管理者権限 — JWT 不要 |
| Web アプリ / リモート CLI | `OmnitronAuth.signIn` が発行する JWT | トークンベースのピア。呼び出しごとに現在の権限を検証 |
| サービス間通信（クラスター、フリート、同期） | 登録済みの SSH 接続経由で到達するノード固有の署名シークレット | 認証済みピア上の短命な `service_role` JWT |

エコシステム内のアプリは**4 つ目**のサーフェスを追加します。これは、いずれかのアプリに対して認証を行うエンドユーザー向けのサーフェスです。推奨されるパターン（本番リファレンスで使用されている方式）は次のとおりです。

| アプリのサーフェス | 信頼ソース | 認証フロー |
| ------------ | ------------ | --------- |
| エンドユーザー HTTP / WS 呼び出し | **アプリ側**のアイデンティティアプリが発行する JWT | ファンアウト先のすべてのアプリで同一の JWT を検証 |

## 3 つの RBAC ロール {#three-rbac-roles}

| ロール | 継承元 | 実行可能な操作 |
| ---- | -------- | ---------------- |
| `viewer` | — | 読み取り専用: 一覧 / 検査 / ステータス / メトリクス / ヘルス / ログ |
| `operator` | `viewer` | `viewer` の権限 + ライフサイクル操作: 起動 / 停止 / 再起動 / リロード / スケール |
| `admin` | `operator`, `viewer` | `operator` の権限 + 任意のコマンド実行、SSH、自動化、`shutdown` / `reloadConfig` / `secrets` / `setMetricsEnabled` |

レプリケーションの取り込みおよびアウトボックスの確認応答（acknowledgement）には、管理者権限またはサービス権限が必要です。`operator` は診断情報を検査できますが、永続化の証跡を偽造したり、キューに入ったレコードを解放したりすることはできません。

メソッドは `VIEWER_ROLES`、`OPERATOR_ROLES`、`ADMIN_ROLES` を通じて明示的なロールリストを宣言します。`@omnitron-dev/access/roles` の共有階層は、アカウント境界およびターミナル境界におけるライブプリンシパルチェックにも対応しています。未知のロールには暗黙的な付与は行われません。

マスターでの人間ユーザーのトークン検証では、PostgreSQL から現在のアカウントロールを読み取ります。古い JWT のロールクレームによって、降格されたロールが維持されることはありません。`OmnitronAccess.describe()` は、実行中サービスのデコレーターと Titan の認可ルールから UI カタログを導出します。[失効時の挙動](./access.md#change-roles-and-revoke-sessions)も参照してください。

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

→ メソッドごとの完全なロールマップについては、[Daemon / RPC サーフェス](./daemon.md#rpc-surface--omnitrondaemon-service)を参照してください。

## ファンアウトアプリ間での共有 JWT {#shared-jwt-across-fan-out-apps}

1 つのアイデンティティ所有者がユーザートークンを発行し、各バックエンドはその署名を検証して、現在のセッションと付与権限を所有者に問い合わせます。署名の有効性だけでは現在の権限は確定しません。人間ユーザーおよびサービスの認証情報は明示的な発行者管理下に置き、署名用の認証情報は信頼境界ごとに分離してください。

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

同梱されている [shared-session プリセット](../titan/modules/shared-session.md)を使用し、アプリケーション所有の `sessionAuthority(sessionId, userId)` アダプターを提供してください。所有者は自身のデータベースを直接読み取り、他のバックエンドは保護された `SessionAuthority` サービスを呼び出します。ブートストラップの配線は 1 つのワークスペースパッケージで共有しつつ、ポリシー定義はブラウザーセーフな Access レイヤーに保持します。

レジストリ互換モードは `sessionRedis` と `sessionLookup` をサポートしていますが、キャッシュエントリを自動的に復元することはありません。キャッシュの復元と失効は共通のシリアライゼーションプロトコルを共有する必要があります。Redis でのキャッシュヒットは、より新しいデータベース上の失効や権限変更が伝播されたことを保証するものではありません。

## ポリシーエンジンを重複させないアプリケーション権限管理 {#application-authority-without-duplicate-policy-engines}

次の 3 つの責務を分離してください。

- **Access** はパーミッションキー、システムロール階層、およびセッションポリシーを評価します。
- **Titan / Titan Auth** は認証情報を検証し、現在の権限を解決して、呼び出しコンテキストを分離し、トランスポート/メソッドのアドミッションを強制します。
- **アプリケーション**は自身のアカウント、割り当て、およびリソースレコードを所有します。その正規アダプターは整合性のあるデータベーススナップショットを読み取り、共有プレディケートを使用します。CLI およびブラウザーのコントロールはこの権限を利用します。

再利用可能なアプリケーションのパーミッションロールは、付与権限を各アカウントにコピーするのではなく、定義を参照するようにしてください。システムランクはそのような定義とは分離して維持します。カスタムロールの名前を変更しても、サービスアイデンティティや管理階層が作成されてはなりません。該当する付与権限は和集合を取りますが、該当するセッションポリシーは**すべて**を満たすことを要求します。割り当てられた定義が見つからない場合は、制限を黙って解除するのではなくアクセスを拒否する必要があります。

機密性の高い割り当て変更は、現在のアクター、ターゲット、およびロール定義とともに直列化してください。委任の上限（delegation ceiling）を検証し、同じ [Titan データベーストランザクション](../titan/modules/database.mdx)内で監査レコードをコミットします。フォームには編集対象のバージョンまたは割り当てを含め、競合する変更が発生した際に別の管理者の作業を上書きするのではなく競合エラーを返すようにしてください。

リフレッシュトークンのローテーション、セッションの延長、およびアクセストークンの発行も 1 つのトランザクションにまとめます。署名または権限ストアでの障害が発生した場合は、提示されたリフレッシュ認証情報を保持する必要があります。リポジトリは Titan のトランザクションコンテキストに参加し、トランザクション/セーブポイントの挙動を Kysera に委譲します。操作の内部で独立したトランザクションを開始してはなりません。互換性キャッシュはコミット後に更新し、認可の判定には使用しないでください。

これらはアプリケーション統合における要件です。shared-session プリセットは、アプリケーションのロール割り当てスキーマ、リフレッシュトークンストア、またはエディターを作成しません。

## 認可の更新を有効化する {#activate-an-authorization-update}

コントローラー、常駐実行オーナー（resident execution owner）、およびアプリケーションランタイムは別個のアーティファクトとして扱ってください。バックエンドのハンドオフが成功してもコントローラーが更新されるだけであり、オーナーやアプリケーションによってすでに読み込まれているコードは置き換わりません。セキュリティロールアウトの完了を宣言する前に、各アーティファクトを検査してください。オーナーの再起動にはアプリケーションのメンテナンスウィンドウが必要です。`handoffSupported` からオーナーを無停止でアップグレードできると推測しないでください。

共有セッション権限の場合は、まず互換性のある追加的スキーマ変更を適用し、その後に権限サービス、そのコンシューマー、およびアカウント管理 UI を更新します。権限エンドポイントは明示的に設定してください。同時の Netron クライアントには一意のルーティングアイデンティティを付与してください。共有の診断用ラベルはアイデンティティではありません。アーティファクトを起動する前に、そのブートストラップアダプターとアプリケーションが同じ Titan ランタイムを解決することを確認してください。

`omnitron access show --json` の出力を Console の **Access** と比較しますが、それぞれのアイデンティティの違いに留意してください。オーナー専用のローカルソケットはローカルの管理者権限を付与するのに対し、ブラウザーはサインイン済みアカウントのロールを持ちます。実際のトークントランスポートを通じて `viewer` と `operator` を検証し、拒否されるメソッドへの直接呼び出しも含めて確認してください。ナビゲーション項目を非表示にするだけではパーミッションチェックになりません。接続中にテストアカウントのロールを変更してセッション失効を検証し、確認後は一時アカウントとそのセッションを削除してください。

コードのロールバック時には追加したカラムを保持してください。新しいパーミッション割り当てやセッション制限が一度使用されると、それらを無視する古いアーティファクトは、スキーマを読み取れたとしても安全なロールバック先にはなりません。復元する前にデータ互換性と認可セマンティクスの両方を確認してください。

## トークンキャッシュ {#token-cache}

shared-session プリセットと Omnitron デーモンは、認証結果のキャッシュを無効化しています。署名検証は独立してキャッシュできます。Netron は永続的なトークンベースのピアを呼び出しごとに再検証するため、実行中のロール変更は再接続なしでメソッドゲートに反映されます。別のアプリケーションが明示的にキャッシュを有効にした場合も、有効期限によってキャッシュ結果の上限が制限されます。

権限ストアの障害は引き続き 503 を返します。古い認可状態の使用は許可されません。実行中の操作はアドミッション時に受け取ったコンテキストを保持します。重要な変更処理では、さらにトランザクションレベルの所有権チェックおよび権限チェックを併用する必要があります。

## `cnf.fp` によるトークンバインディング {#token-binding-via-cnffp}

標準的な JWT 認証には 1 つの弱点があります。盗まれた短命トークンであっても、有効期限が切れるまでは機能してしまう点です。**`cnf.fp` は JWT をリフレッシュチェーンにバインドします** — チェーンがローテーションまたは失効すると、JWT は有効期限前であっても即座に無効になります。

仕組みは次のとおりです。

1. アイデンティティアプリがリフレッシュトークンを発行し、その ID `rtid` を記録します。
2. アクセス JWT を生成する際、JWT クレームに `cnf.fp = HMAC(secret, rtid)` を埋め込みます。
3. 各バックエンドは署名 + セッションを検証した後、さらに次の処理を行います。
   a. 正規の権限スナップショットから、セッションの**現在アクティブな**リフレッシュトークン ID を検索します。
   b. `HMAC(secret, currentRtid)` を計算します。
   c. `cnf.fp` が一致しない場合は、401 として拒否します。

その結果、リフレッシュチェーンがローテーションされた場合（ユーザーが別の場所でサインインした場合）や失効された場合（ユーザーがパスワードを変更した場合）に、`exp` を待つことなく JWT が即座に機能しなくなります。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

慣例として HMAC シークレットは JWT 署名キーと同じものを使用します。これにより、ローテーション面が 1 つに集約され、`kid` メカニズムで一元管理できます。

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

リフレッシュトークンは**使い捨て**です — `rtid_N` を使用するとそれは無効化され、`rtid_N+1` が生成されます。古いリフレッシュトークンの再利用は、トークン盗難の強い兆候となります。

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

発行時には、JWT ヘッダーに `kid: 'k2025-04'` を設定します。検証側は `kid` によって一致するキーを選択します。ローテーションの手順は次のとおりです。

1. 新しい `kid` の下で新しいキーを追加します。
2. 新しい `kid` での署名を開始します（全体で協調デプロイします）。
3. 古いキーによるすべてのトークンが期限切れ（`exp`）になるまで待機します。
4. `verificationKeys` から古いキーを削除します。

ダウンタイムゼロ、強制サインアウトゼロを実現できます。

## RLS コンテキスト伝播 {#rls-context-propagation}

Netron 認証マネージャーは呼び出しメタデータに `authContext` を設定し、**呼び出しラッパー（invocation wrapper）**がそれを Kysera の RLS スコープにマッピングすることで、Postgres ポリシーが適切なセッション変数を参照できるようにします。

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

認証済みの呼び出しは、その呼び出し期間中にわたって RLS コンテキストをインストールします。Kysera RLS プラグインを設定したリポジトリは、そのコンテキストを読み取ります。このラッパーは、認証コンテキストを持たない呼び出しをアプリケーションのパブリックメソッドおよびデータベースポリシーへとそのまま通過させます。

:::note{title="1 つのラッパー、2 つの適用箇所"}
`transport/http/server.ts` はリクエストごとにラッパーを適用します。すべてのソケットトランスポート（WebSocket、TCP、Unix）は `remote-peer.ts` を経由してディスパッチされ、`CALL` ブランチで呼び出しごとにラッパーを適用し、同じ形状のメタデータマップを構築します。そのため、HTTP 向けに書かれたラッパーがそのまま変更なしで動作します。

最近までは HTTP 側の半分しか存在せず、WebSocket 経由で到着した呼び出しは **RLS コンテキストなし**で実行されていました。これはフェイルオープンではなくフェイルクローズ（Kysera が `SELECT` に成立不可能なプレディケートを与え、`UPDATE` / `DELETE` が 1 行も変更しないようにする動作）になっていたため、単に空のリアルタイムページとして表面化していました。エラーではなく「データなし」と同じ見え方をしたため、問題の発見が遅れました。
:::

## エンドユーザー RBAC 向けのロール階層パターン {#role-hierarchy-patterns-for-end-user-rbac}

アプリケーション独自のロールシステム（上記のオペレーターロールとは別個のもの）については、階層を宣言し、優先順位の処理をライブラリ関数に委ねてください。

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

一元化された階層により、機能ごとの場当たり的なチェックが不要になります。階層的な可視性（検索結果、プロフィール表示）や階層的なモデレーション（誰が誰を BAN できるか）は、これらのプリミティブから構成できます。

## 匿名エンドポイントとサービス間エンドポイント {#anonymous-and-service-to-service-endpoints}

メソッドごとに次の3つの認証形式があります。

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

マスターからノードへの経路は、`cluster/mesh-link.ts` と `cluster/slave-connector.ts` に実装されています。ノードの登録済み SSH 接続を使用してそのノードの署名シークレットを取得し、発行者 `omnitron` とロール `service_role`（デフォルトの有効期限は 5 分）を持つ HS256 JWT を発行したうえで、永続ピアを認証します。各 RPC では、そのアイデンティティを明示的に許可する必要があります。`CONTROL_PLANE_ROLES` と `CONTROL_PLANE_READ_ROLES` により、この区別を再利用できるようになっています。

マシンアイデンティティは、人間のロール階層の外側に位置します。これによりアカウント管理権限やインタラクティブ SSH 権限が付与されることはありません。`service_role` を持つ人間用アカウントを作成したり、Console セッションをマシン認証情報として再利用したり、ロールランクからマシンアクセスを推測したりしないでください。

## API キーパターン（ヘッドレス連携向け） {#api-key-pattern-for-headless-integrations}

インタラクティブなサインインを経由すべきではない CI エージェント、パートナー連携、またはスクリプト化されたクライアント向けには、次のようにします。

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

次に、認証マネージャーで JWT または API キーのいずれかを受け入れるようにします。

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API キーには独自のスコープリスト（JWT ロールより狭い範囲）が含まれるため、キーが漏洩しても許可された操作のみに制限されます。

## TOTP / WebAuthn による第2要素認証 {#totp--webauthn-second-factor}

人間のユーザー（特に管理者）に対しては、サインイン時に第2要素を要求します。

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

WebAuthn / パスキーのほうがより強固ですが、フローの形式は同じです。

現在、Console には MFA の登録フローも検証フローもありません。保存されている `totpEnabled` / `pgpEnabled` フィールドは MFA を実装するものではありません。また、`requiresMfa` は強制される Titan RPC オプションではありません。将来の第2要素ゲートでは、UI でその機能を表示する前に、サーバー側で証明を検証し、現在のセッションにバインドし、共有認可パスで強制する必要があります。

## インストールオーナーとしてペアリング済みアカウントを復旧する {#installation-owner-recovery}

アクセスを失う前に、インストールのコミッショニング、アプリケーションアカウントのペアリング、および Console でのオーナー登録を行ってください。オフライン復旧コードはパスキーとは別に保管してください。復旧機能は、その特定のインストールとペアリング済みアカウントに対して利用できます。

復旧時には、オーナーが Console でアカウントと操作を確認し、パスキーと未使用のコード 1 つで承認します。アプリケーションは置換後のパスワードを受け取り、そのアカウントの既存セッションを失効させ、同じトランザクション内で結果を記録します。応答が失われた後でも、アプリケーションのレプリカは元の操作に対する署名済みレシートを読み取ることができます。キャンセル処理では、アプリケーションがすでにコミット済みの変更を考慮する必要があります。[アプリケーション連携](../titan/modules/auth.mdx#owner-recovery-protocol) · [コミッショニングおよび復旧プロトコル](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket における認証 {#auth-in-websockets}

WS 認証は、**アップグレードリクエスト**でのみ検証されます。

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

アップグレード後、Netron は認証情報を非公開で保持し、各呼び出しの前にその権限を再検証します。変更されたロールはメソッドゲートに反映され、失効または期限切れの認証情報は拒否されます。シリアライズされたコンテキストに認証情報が公開されることはありません。

ソケットが開いている間のトークンローテーションについては、クライアントが `token.expiring-soon` プッシュを受信し、HTTP 経由でトークンを更新してから WS に再接続します。アプリケーションは明示的に有効化された認証タスクを使用することもできますが、HTTP Cookie のみを使用するアプリケーションでは既存の更新フローを維持してください。

## プライベートランタイムストレージ {#private-runtime-storage}

POSIX システムでは、ランタイムディレクトリは `0700` に、ステート、バックアップ、およびジャーナルファイルは `0600` に保護（シール）されます。保護処理では、末尾のシンボリックリンクを辿らずに対象を開き、ファイル種別と所有者を確認し、その開いたファイルに対してパーミッションを変更して結果を検証します。共有されたハードリンクファイルや不整合な所有者は拒否されます。パーミッション変更の失敗は操作の失敗として扱われ、安全でないバックアップが成功したとはみなされません。

メインファイルは存在している必要があります。オプションの SQLite `-wal` / `-shm` 付随ファイルが見つからない場合は許容されますが、その他のアクセスエラーはそのまま伝播します。プライベートランタイムファイルの代替としてシンボリックリンクを使用しないでください。これらのチェックは POSIX 固有のものであり、Windows デプロイでは同等の所有者限定 ACL ポリシーが必要です。なお、これらのチェックは、書き込み可能な親ディレクトリを特権ローカルプロセスに対するサンドボックスに変えるものではありません。

## 監査ログ {#audit-logging}

デーモンは `AuditService` を通じてコントロールプレーンのイベントを保存します。現在のワイヤフィールドは `action`、`resourceType`、`resourceId`、`details` であり、アクターのアイデンティティはリクエストコンテキストから取得されます。イベントは Console の **Audit** ページまたは `omnitron audit` から参照できます。

アカウントの作成、ロールの変更、セッションの失効は、変更処理と同じ PostgreSQL トランザクション内で監査行を書き込みます。監査の書き込みに失敗すると、変更もロールバックされます。インタラクティブ SSH では、ホストトラストの変更やセッション開始の前に監査の書き込みが成功している必要があり、ライフサイクル完了時の記録はベストエフォートで行われます。古い運用パスの多くは、可用性を維持するために引き続きベストエフォートの監査を使用しています。これらの保証レベルは異なるため、普遍的なフェイルクローズ型監査ポリシーとして説明してはなりません。

トークン、パスワード、SSH 鍵、コマンド、およびターミナルのトランスクリプトは、新しいアカウント / ターミナルの監査詳細から除外されます。データベースの監査証跡は改ざん検知可能な外部アーカイブではないため、その特性が必要なデプロイでは別途管理された監査シンクが必要です。

## アンチパターン {#anti-patterns}

- **RPC サーフェスより弱いカスタム HTTP ルートでの認証チェック。** 両方のパスから常に同じアクセス述語（`assertAccess`、`requireRole`）を呼び出してください。
- **URL 内のトークン。** プロキシログ、ブラウザ履歴、Referer ヘッダーに残ります。常に `Authorization: Bearer` を使用してください。
- **重要な操作で `cnf.fp` を使用しないこと。** 読み取り API であれば 15 分間の JWT でも問題ありませんが、破壊的な操作ではローテーション時に即座に無効化できるようトークンバインディングを優先してください。
- **「内部」サービスで RLS をスキップすること。** 内部呼び出し元も独自の AuthContext を保持しています。アイデンティティアプリ自身のクエリであっても、多層防御として RLS の恩恵を受けます。
- **スコープのない API キー。** スコープのない API キーは、事実上の全権限を持つ認証情報と同じです。常にスコープリストを必須にしてください。
- **すべてに対して 1 つのキーを使い回すこと。** ローテーションや失効をきめ細かく行えるよう、連携ごとにキーを分離してください。
- **トークンをログに出力すること。** デバッグレベルであっても、ログに JWT が出力されると、ログへのアクセス権を持つ誰もがユーザーになりすますことが可能になります。失敗時には `kid` + `code` のみをログに記録し、トークン全体は決して記録しないでください。
- **変更を行うエンドポイントでの `allowAnonymous: true`。** 明示的に設定してください。読み取り専用の自動検出であれば問題ありませんが、状態を書き込む操作にはすべて認証を必須にすべきです。

## 関連項目 {#see-also}

- [デーモン / 認証フロー](./daemon.md#auth-flow) — デーモン自身の認証
- [Console アクセス](./access.md) — アカウント管理と有効な権限
- [SSH ワークスペース](./terminal.md) — ピン留めされたターミナルと所有権
- [サービスリファレンス](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess`、およびターミナルメソッド
- [ベストプラクティス / 共有認証](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT モジュールリファレンス
- [`titan-database`](../titan/modules/database.mdx) — RLS プラグイン
