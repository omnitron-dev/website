---
sidebar_position: 8
id: "ja/titan/recipes/oauth-callback"
slug: "/ja/docs/titan/recipes/oauth-callback"
title: "OAuth コールバック"
description: "Titan の認証プリミティブ周辺における、アプリケーション所有の OAuth state およびセッション境界について解説します。"
locale: "ja"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# OAuth コールバック {#oauth-callback}

Titan は JWT 検証、署名付きリソーストークン、レート制限、ストレージの構成要素を提供します。完全な OAuth クライアントやワンタイム使用の OAuth state ストアは実装していません。このページでは、それらのプリミティブの周辺で必要となるアプリケーション境界について説明します。モジュールをインポートするだけでは、動作可能でリプレイ攻撃に耐性のあるログインフローは構築されません。

## 構成の全体像 {#shape}

- ランダムな state と PKCE verifier を生成し、認可リクエストでは challenge のみを送信します。
- state を開始元のブラウザ／セッションにバインドし、有効期限チェックを伴うアトミックな消費（consume）を行います。
- 設定されたプロバイダーでコードを交換し、そのプロバイダーの鍵およびクレームに対して ID トークンを検証します。
- アプリケーションのセッション権限主体（session authority）と選択した Cookie ポリシーを通じて、ローカルセッションを作成します。

`titan-cache` にはアトミックな compare-and-consume API がありません。`get` と `delete` を個別に呼び出すと競合状態が発生する可能性があり、またリクエストをブラウザにバインドすることもできません。署名付きリソーストークンには有効期限と一意の ID がありますが、組み込みのワンタイム消費ストアはありません。

## アーキテクチャ {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## セットアップ {#setup}

プロバイダーの実際のアルゴリズム、JWKS URL、issuer、audience に合わせて JWT 検証器を設定します。対称鍵によるローカルセッション用シークレットは、外部プロバイダーの検証鍵ではありません。無関係な issuer や audience に対して単一の検証器設定を再利用しないでください。

また、アプリケーション側でアトミックな消費機能を備えた信頼できる state ストア、HTTP ルート／Cookie、プロバイダー設定、トークン交換、ローカルセッション作成を提供する必要があります。コールバックが別のレプリカに到達する可能性がある場合は、共有ストレージに state を永続化してください。LRU キャッシュは state をエビクションする可能性があり、レプリカ間での消費保証がありません。

レート制限は実際の HTTP/RPC ハンドラーに適用してください。`TitanRateLimitModule` を登録するだけでは、計測・組み込みされていないエンドポイントは保護されません。

## 実装 {#implementation}

PKCE の生成は Node の暗号プリミティブを使用したアプリケーションコードで行います。

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

以下は **アプリケーションが所有するコントラクト** であり、Titan からのエクスポートではありません。

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

選択したデータベースまたは Redis スクリプトでこのアトミック操作を実装し、テストしてください。コールバックは結果が見つからない場合、トークン交換の前にリクエストを拒否します。`get` に続けて `delete` を実行する方法も、`createSignedToken` も、このコントラクトを実装するものではありません。

トークン交換後、ローカルセッションを発行する前にプロバイダーの ID トークンとアプリケーション固有のクレームを検証してください。`JWTService.createSignedToken` はリソースペイロード（`resourceId`、`resourcePath`、`operation`、オプションの `transform`）に署名するものであり、汎用的なログイン／セッション発行 API ではありません。アプリケーションがブートストラップリンクを使用する場合は、さらにそのワンタイムグラントを保存し、アトミックに消費する必要があります。短い有効期限を設定するだけでは再利用は防げません。

## モジュール間連携の注意点 {#cross-module-wiring-notes}

| 関心事 | 境界 |
| --- | --- |
| State と PKCE | アプリケーションでの生成、ブラウザバインディング、共有有効期限、アトミックな消費 |
| プロバイダー JWT | プロバイダー固有の鍵／issuer／audience を用いた `JWTService.verify`。完全な OAuth クライアントの振る舞いはアプリケーションコード側の責務 |
| State キャッシュ | キャッシュ TTL と `get`／`delete` ではワンタイム使用は保証されない |
| 署名付きリソーストークン | 署名と有効期限のみであり、セッション作成やリプレイ防止ではない |
| レート制限 | 実際の開始ハンドラーとコールバックハンドラーに適用する |
| セッション | アプリケーションの権限主体が本人性を検証し、セッションの作成／失効を行う |
| リフレッシュトークン | アプリケーションの保護されたサーバーサイドストアに保持する |

## 本番環境チェックリスト {#production-checklist}

- 並行コールバックのテスト：同じブラウザにバインドされた state を消費できるのは 1 つだけであることを確認します。
- 有効期限切れの state、および開始元のブラウザ／セッションとは異なる環境からのコールバックを拒否します。
- ローカルセッションを作成する前に、選択したプロバイダーの ID トークンを検証します。
- リダイレクト URI とプロバイダーのエンドポイントは、信頼できるアプリケーション設定内で管理します。
- レプリカ間および再起動をまたいだコールバックのルーティングと state ストレージの動作を検証します。
- ブートストラップグラントを使用する場合は、署名検証とは別に、アトミックな消費とリプレイ拒否をテストします。

## 関連項目 {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + 署名付き URL
- [`titan-cache`](../modules/cache.mdx) — state ストレージ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 両方のエンドポイントを保護する
- [API サービススタック](./api-service.md) — ユーザー認証後に実行される構成
