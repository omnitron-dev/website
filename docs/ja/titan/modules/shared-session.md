---
id: "ja/titan/modules/shared-session"
slug: "/ja/docs/titan/modules/shared-session"
title: "共有セッション認証"
description: "バックエンド間におけるライブセッション権限、失効処理、および一貫した権限付与。"
locale: "ja"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# 共有セッション認証 {#shared-session-authentication}

`createSharedSessionAuthManager` は、`IJWTService` を通じて JWT を検証し、人間の認証情報をライブセッションにバインドします。サインイン、永続化、ロール語彙、およびセッション作成はアプリケーション側が所有します。Titan はクレームの検証とトランスポート層での強制適用を担当します。純粋なポリシールールは [Access](../../auth/access-policy.md) が提供します。

## 正規権限 {#canonical-authority}

セッション、アカウント、またはロール権限に対してコミットされた変更を次のリクエストに即座に反映する必要がある場合は、このモードを使用します。単一の一貫したスナップショットからセッションと付与権限を返してください。キャッシュされた JWT の権限配列から権限を再構築しないでください。

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` は、存在しないプリンシパルまたは失効済みのプリンシパルに対しては `undefined` を返し、それ以外の場合は `userId`、`expiresAt`、`isRevoked`、`roles`、および `permissions` を含むレコードを返します。`activeRefreshTokenId` を含めることもできます。アカウント停止、MFA 証明、およびロール条件は、このアプリケーション所有のルックアップ内で処理します。プリセットはレスポンスを検証し、サブジェクトと所有者が一致しない場合は拒否します。現在のロールと権限が、対応する JWT クレームを置き換えます。

データベースまたは RPC の障害時は 503 を返します。障害によってリクエストが認証済みになったり、ユーザーがサインアウトしたという誤った判定になったりすることはありません。存在しないセッション、期限切れのセッション、または失効済みのセッションは 401 として拒否されます。トークンや署名用マテリアルはログに出力しないでください。

## 連携するバックエンド {#cooperating-backends}

`@omnitron-dev/titan-auth/preset/session-authority` の `SessionAuthorityService` は、このルックアップを Netron に適合させます。

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` には、`service_role` と `sessions.resolve` の**両方**が必要です。ベアラ認証情報を含まない最小限の権限スナップショットを返します。コンシューマーは、認証済みの Netron クライアントを通じてこのサービスを呼び出す `sessionAuthority` コールバックを提供します。有限のデッドラインを設定し、アプリケーションの終了時にそのクライアントを破棄してください。所有者が利用できない場合に、古い付与権限へフォールバックしないでください。

コンシューマーよりも先に所有者エンドポイントをデプロイしてください。高可用性を確保するため、冗長化された所有者インスタンスと適切なデータベースフェイルオーバーポリシーを用意してください。このルックアップは読み取り専用であり、リトライ回数には上限を設ける必要があります。このコントラクトにより、すべてのバックエンドにアカウントスキーマや権限エンジンの複製を持つ必要がなくなります。

## レジストリ互換モード {#registry-compatibility-mode}

あるいは、`get(key)` と、レジストリミスまたは障害時向けの任意の `sessionLookup(sessionId)` を持つ `sessionRedis` を指定することもできます。このルックアップは `userId`、`expiresAt`、`isRevoked`、および任意で `activeRefreshTokenId` を返します。正常なレジストリにヒットした場合、フォールバックは参照されません。

このプリセットは **Redis への書き込みを一切行いません**。ルックアップ後に無条件でキャッシュへ書き込むと、同時に失効されたセッションを復活させてしまう恐れがあります。エントリの復元は、失効処理と直列化されたアダプターを通じてのみ行ってください。レジストリモードの鮮度はその更新プロトコルに依存するため、コミット済み状態を即座に強制適用したい場合は正規モードを使用してください。

## 認証情報と有効期限 {#credentials-and-expiry}

人間のトークンには、長さが制限された文字列の `sub` クレームおよび `sid` クレームと、有限かつ有効期限内の整数 `exp` が必要です。`service_role` を主張する人間のセッションは拒否されます。サービストークンでは `sid` を省略し、別途管理されたサービス認証情報フローを通じて発行する必要があります。ロールの継承によって人間をその階層に昇格させることはできません。

Netron は、呼び出し、プロパティアクセス、およびコアタスクの前に、トークンに基づく永続ピアを再検証します。検証済みのコンテキストは、プロパティのゲッターおよびセッターを含むその呼び出しにバインドされます。認証キャッシュエントリの有効期間はトークンの有効期限によって制限されます。すでに許可された呼び出しはそのスナップショットを保持するため、機密性の高い書き込み処理では、トランザクションのロック下でも所有権と現在の権限を強制適用する必要があります。

| オプション | 意味 |
| --- | --- |
| `expectedIssuer` | デフォルトは `omnitron` です。`null` を指定すると発行者チェックを明示的に無効にします |
| `sessionAuthority` | 検証ごとにライブセッションと付与権限を取得します。レジストリモードをバイパスします |
| `sessionKeyPrefix` | レジストリの名前空間です。デフォルトは `omni:session:` です |
| `cacheTtl` | 非推奨です。このプリセットは認証結果をキャッシュしません |
| `cnfHmacSecret` | アクティブなリフレッシュトークン ID と照合してアクセストークンの確認情報を検証します |
| `roleExpander` | 任意のアプリケーションロール階層です |

署名の検証結果は `IJWTService` によってキャッシュされる場合がありますが、ライブ権限の判定はそれとは独立して行われます。シークレットが設定された正規モードで `cnf.fp` が存在する場合、アクティブなリフレッシュトークン ID が欠落または変更されていると認証情報は拒否されます。リフレッシュトークン ID を持たない従来のレジストリ値では、この保証を提供できません。発行者と検証者は、バインディングシークレットおよびローテーションプロトコルについて合意している必要があります。

## セッション条件 {#session-conditions}

`@omnitron-dev/access/session-policy` の `evaluateSessionPolicy` は、`requireMfa`、分単位の絶対的な `maxSessionDuration`、および IANA タイムゾーンを使用した `timeWindows` に対する純粋な評価関数を提供します。元のセッション作成時刻と、完了した MFA の永続化された証明を指定してください。登録済みであることだけでは不十分です。保護されたすべてのリクエストおよび更新時に評価を行ってください。トークンを更新してもセッションの経過時間はリセットされてはなりません。不明な条件や不正な形式の条件はフェイルクローズで拒否されます。

関連するライフサイクルについては、[JWT 設定](./auth.mdx)、[RPC 認証](../netron/authentication.md)、および[トークン発行](../../auth/token-issuance.md)を参照してください。
