---
sidebar_position: 8
id: "ja/auth/token-issuance"
slug: "/ja/docs/auth/token-issuance"
title: "トークンの発行とトランスポート"
description: "署名済みトークンを Netron クライアントへ届ける方法と、以降のサーバーでの検証方法を選択します。"
locale: "ja"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# トークンの発行とトランスポート {#token-issuance-transports}

サインイン成功後にトークンをどこへ渡すかは、サービスではなく**トランスポート**の決定事項です。トークンをクライアントが保存するためにレスポンスボディで送信する場合でも、クライアントからは直接見えない `HttpOnly` Cookie で送信する場合でも、同じ `signin` ハンドラーがそのまま動作します。

サービスコードは*何*を発行するかを指定し、設定された `ITokenTransport` がそれをクライアントへ*どのように*届けるかを決定します。

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

`@omnitron-dev/titan-auth` を使用するアプリケーション構成向けに、このパッケージは `createOmniCookieTransport` および `createOmniCompositeCookieBearer` もエクスポートしています。いずれも `{ transport, csrf, accessCookieName }` を返します（本番環境で `secure: false` が設定されている場合はフェイルファストし、ホスト専用の HTTPS 本番モードでは `__Host-` プレフィックス — `__Host-omni_access` / `__Host-omni_refresh` — を自動的に付与します）。トークン以外の補助的な Cookie には `issueCookie` と `clearCookie` を使用し、ハンドラー内で受信リクエストのオリジンを確認するには `readRequestOrigin` を使用してください。

## 発行 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

上記のように、Cookie モードであってもトークンはレスポンスボディに含めて返してください。**Cookie モードではシリアライズ前にボディからトークンが取り除かれ**、ベアラモードではボディがそのまま維持されます。どちらのモードにも対応できるようハンドラーを一度だけ記述することが重要です。ボディにトークンを含めないハンドラーはベアラモードに切り替えられず、`issueTokens` を呼び出さないハンドラーは Cookie モードに切り替えられません。

`issueTokens` は冪等であり、1 つのリクエスト内では最後の呼び出しが有効になります。

## クリア {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie モードでは、登録されているすべての Cookie に対して `Max-Age=0` を出力します。ベアラモードでは何も行われません（クライアントが自身のストレージをクリアします）。

## Cookie の読み取り {#reading-a-cookie-back}

`readRequestCookie(name)` は**現在のリクエストの `Cookie` ヘッダー**を読み取り、ヘッダーまたは該当の Cookie が存在しない場合は `null` を返します。クライアントがボディに含めなかった値をサービスコードから参照するための、唯一サポートされた方法です。

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

このフォールバック順は意図的なものです。同じハンドラーでベアラモードのクライアントにも対応できるよう、明示的なボディの値が優先され、ボディに何も含まれない Cookie モードのクライアントでは Cookie の値が使用されます。

## コンテキストの取得方法 {#how-the-context-is-found}

どちらのヘルパーも `AsyncLocalStorage` を使用して現在のリクエストのメタデータにアクセスするため、`@Public` メソッドがフレームワークのコンテキスト引数を受け取る必要は**ありません**。HTTP トランスポートは、すべてのハンドラー呼び出しの前後でこのフレームを開始します。

ヘルパーを直接呼び出す単体テストや、独自のコンテキストを保持するミドルウェアなど、そのようなフレームの外側ではコンテキストを明示的に渡してください。

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

実行中のフレームも明示的なコンテキストもない状態でいずれかを呼び出すと、これら 2 つの解決策を示した上で**例外がスローされます**。何もせず静かにスキップすることはありません（サインアウト処理でスキップされると、ユーザーが終了したと思っているセッションが残ってしまいます）。

## トランスポートの種類 {#the-transports}

`Netron.tokenTransport` のデフォルトは `BearerTokenTransport` です。

| トランスポート | `usesCookies` | `extract` の読み取り元 | `issue` の書き込み先 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` ヘッダー | なし（ボディでトークンを返します） |
| `cookie` | `true` | `Cookie` ヘッダー | `Set-Cookie`（ボディからはトークンを削除します） |
| `composite` | `true`（いずれかのメンバーが Cookie を使用する場合） | リクエストごとに Cookie またはベアラを読み取り | `isBrowserRequest(req)` に応じてリクエストごとに**1 つ**のチャネルを選択します。ブラウザーからのリクエスト（`Origin` または `Sec-Fetch-Site` が存在する場合、あるいは `req === undefined` の場合）には Cookie の `Set-Cookie` のみを出力してボディからトークンを削除し、非ブラウザークライアント（CLI、モバイル、サーバー間通信）には Cookie を付与せずベアラのボディのみを返します |

`usesCookies` は単なる飾りではありません。**2 つのミドルウェアがこの値に基づいて動作を切り替えます** — `createCsrfMiddleware`（CSRF ダブルサブミットチェック）と `createOriginMiddleware`（オリジン許可リストチェック）です。ベアクライアントは認証情報を自動的に付与しないため悪意のあるページから操作されることがないという前提のもと、この値が `false` の場合、両ミドルウェアはチェックをスキップします。そのため、Cookie を扱うトランスポートでこれを宣言しないと、両方の保護機能が警告なしに無効になってしまいます。

`CompositeTokenTransport` は、**同じエンドポイント上でブラウザーには Cookie、非ブラウザークライアント（CLI、モバイル、各種サービス）にはベアラを提供するため**のものです。既存のブラウザー向けベアラページを段階的に移行するためのものではありません（ブラウザーからのリクエストは常に Cookie 分岐を通り、レスポンスボディからトークンが削除されます）。いずれかのメンバーが Cookie を使用している場合、CSRF 保護とオリジン保護が有効のまま維持されるよう、常に `usesCookies: true` を報告します。

## CSRF 保護の 2 つの要素（いずれも任意設定） {#csrf-is-two-pieces-and-both-are-optional}

Cookie モードにしただけでは CSRF 保護は有効になりません。次の 2 つを設定する必要があり、いずれもデフォルトでは未設定です。

1. `CookieTokenTransport` の `csrf` マネージャー。これにより、`issue()` がサインインとリフレッシュのたびに（認証 Cookie とは異なりクライアントの JS から読み取り可能な）CSRF Cookie を発行し、サインアウト時にクリアするようになります。
2. サーバーに導入する `createCsrfMiddleware(...)`。これにより、保護対象の RPC でダブルサブミット検証が強制されます。

| トランスポートの `csrf` | ミドルウェア | 結果 |
| --- | --- | --- |
| 設定済み | 導入済み | 保護されます |
| 設定済み | 未導入 | 誰も検証しない CSRF Cookie が発行されるだけです |
| 未設定 | 導入済み | **Cookie 認証のリクエストがすべて拒否されます** — 送信すべき Cookie が発行されないため、検証が常に失敗します |
| 未設定 | 未導入 | **CSRF 保護が一切機能せず**、警告も出ません |

3 行目は即座に明確なエラーとなるため、むしろ安全なケースです。注意すべきなのは 4 行目です。どちらも設定されていない Cookie モードのデプロイは、悪意のあるページから攻撃を受けるまで一見完全に動作しているように見えます。

ミドルウェア自体の判定はフェイルクローズで動作しますが、次の 2 つの設定項目は明示的に連携させる必要があります。

1. **本番環境で `accessCookieName` を一致させる（CSRF ミドルウェアと Origin ミドルウェアの両方）:** `createCsrfMiddleware` と `createOriginMiddleware` はどちらも `accessCookieName` のデフォルト値が `'omni_access'` ですが、`createOmniCookieTransport()` と `createOmniCompositeCookieBearer()` は HTTPS ホスト専用の本番モードで Cookie に `'__Host-omni_access'` というプレフィックスを付けます。トランスポートが実際に設定する Cookie 名と `accessCookieName` が一致しない場合、両ミドルウェアはすべてのリクエストを Cookie なしとみなし、**CSRF 検証とオリジン検証の両方が警告なしにバイパスされます**。ファクトリから `{ transport, csrf, accessCookieName }` を分割代入で取り出し、同じ `accessCookieName` を両方のミドルウェアに必ず渡してください。

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` は `OriginMiddlewareOptions` として `allowedOrigins: true | string[]`、`exempt?: string[]`、`accessCookieName?: string`（デフォルトは `'omni_access'`）、`alwaysEnforce?: boolean` を受け取ります。Cookie 認証されたブラウザーリクエストで `Origin` が欠落している場合はフェイルクローズします。
2. **`exempt` を明示的に宣言する:** `exempt` のデフォルトは `[]` です（デフォルトで除外されるメソッドはありません）。CSRF Cookie がまだ存在しない状態でリクエストを受け付ける必要がある未認証の Cookie 発行メソッド（サインイン、リフレッシュ、サインアウトなど）がある場合は、それらを明示的に列挙してください。

`Request` オブジェクトが存在しないリクエストにはバイパスではなく空のヘッダーセットが割り当てられ、検証に失敗すると `FORBIDDEN` をスローして、トークンのバイト列を含めずにオリジン付きで `auth.csrf_violation` をログに記録します。検証がスキップされるのは、ベアラトランスポート、明示的に `exempt` に指定されたメソッド、および一致するアクセス Cookie を持たないリクエスト（ベアラまたは匿名呼び出し元）のみです。

## 各モードがクライアントに前提とする要件 {#what-each-mode-assumes-of-the-client}

Cookie モードでは、JavaScript から読み取れない形でブラウザーが認証情報を保持します。そのため、`localStorage` からトークンが盗まれることも、アプリケーションが手動でトークンを付与する必要もありません。その引き換えに、ブラウザーが自動的に認証情報を送信するようになるため、リクエストに CSRF 保護が必要になります。

ベアラモードはその逆のトレードオフです。クライアントがトークンの保存とヘッダーの送信に責任を持つ代わりに、自動付与される情報がないため CSRF チェックは不要になります。
