---
sidebar_position: 8
id: "ja/auth/token-issuance"
slug: "/ja/docs/auth/token-issuance"
title: "トークンの発行とトランスポート"
description: "署名済みトークンを Netron クライアントへ届ける方法と、以降のリクエストでサーバーがそれを検証する方法を選択します。"
locale: "ja"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# トークンの発行とトランスポート {#token-issuance-transports}

サインイン成功後にトークンをどこへ送るかは、サービスではなく**トランスポート**の判断です。クライアントが保存するためにレスポンスボディで送信する場合でも、クライアントからは参照できない `HttpOnly` Cookie で送信する場合でも、同じ `signin` ハンドラーがそのまま動作します。

サービスコードは*何を*発行するかを指定し、設定された `ITokenTransport` がそれをクライアントへ*どのように*届けるかを決定します。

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

`@omnitron-dev/titan-auth` を使用するアプリケーション構成では、このパッケージから `createOmniCookieTransport` と `createOmniCompositeCookieBearer` もエクスポートされています。いずれも `{ transport, csrf, accessCookieName }` を返します（本番環境で `secure: false` が設定されている場合はフェイルファストし、ホスト限定の HTTPS 本番モードでは `__Host-` プレフィックス — `__Host-omni_access` / `__Host-omni_refresh` — を自動的に適用します）。トークン以外の補助的な Cookie には `issueCookie` と `clearCookie` を使用し、ハンドラー内で受信リクエストのオリジンを確認するには `readRequestOrigin` を使用してください。

## 発行 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Cookie モードであっても、上記のコードのようにボディにトークンを含めて返してください。**Cookie モードではシリアライズ前にボディからトークンが取り除かれます**。一方、Bearer モードではボディはそのまま残されます。ハンドラーを両モード向けに 1 回だけ記述できるようにすることが要点です。ボディからトークンを省略したハンドラーは Bearer に切り替えられず、`issueTokens` を省略したハンドラーは Cookie に切り替えられません。

`issueTokens` はべき等であり、1 つのリクエスト内での最後の呼び出しが有効になります。

## クリア {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie モードでは、登録されているすべての Cookie に対して `Max-Age=0` を出力します。Bearer モードでは何も行われません（クライアント側が自身のストレージをクリアします）。

## Cookie の読み取り {#reading-a-cookie-back}

`readRequestCookie(name)` は**現在のリクエストの `Cookie` ヘッダー**を読み取り、ヘッダーまたは該当の Cookie が存在しない場合は `null` を返します。クライアントがボディに含めなかった値をサービスコードから参照するための、唯一サポートされている方法です。

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

このフォールバック順序は意図的なものです。明示的なボディの値が優先されるため同じハンドラーで Bearer クライアントを処理でき、ボディに値を持たない Cookie モードのクライアントに対しては Cookie が応答します。

## コンテキストの取得方法 {#how-the-context-is-found}

どちらのヘルパーも `AsyncLocalStorage` を使用して現在のリクエストのメタデータにアクセスするため、`@Public` メソッドがフレームワークのコンテキスト引数を受け取る必要は**ありません**。HTTP トランスポートはすべてのハンドラー呼び出しを囲む形でこのフレームを開始します。

ヘルパーを直接呼び出すユニットテストや独自のコンテキストを保持するミドルウェアなど、そのようなフレームの外側では、コンテキストを明示的に渡してください。

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

周囲のフレームも明示的なコンテキストもない状態でいずれかを呼び出すと、2 つの対処法を示して**例外がスローされます**。何もせず静かに処理をスキップすることはありません（サインアウトの場合、ユーザーが終了したと思い込んでいるセッションが残ってしまうためです）。

## トランスポートの種類 {#the-transports}

`Netron.tokenTransport` のデフォルトは `BearerTokenTransport` です。

| トランスポート | `usesCookies` | `extract` の読み取り対象 | `issue` の書き込み内容 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | `Authorization` ヘッダー | なし（ボディがトークンを保持します） |
| `cookie`    | `true`        | `Cookie` ヘッダー        | `Set-Cookie` を書き込み、ボディから削除します |
| `composite` | `true`（いずれかのメンバーが Cookie を使用する場合） | リクエストごとに Cookie または Bearer | `isBrowserRequest(req)` によりリクエストごとに **1 つ**のチャネルを選択します。ブラウザーからのリクエスト（`Origin` または `Sec-Fetch-Site` が存在するか、`req === undefined`）には Cookie の `Set-Cookie` のみを使用しボディからは削除します。非ブラウザークライアント（CLI、モバイル、サーバー間通信）には Cookie を使用せず Bearer ボディのみを返します |

`usesCookies` は単なる飾りではありません。`createCsrfMiddleware`（CSRF ダブルサブミットチェック）と `createOriginMiddleware`（オリジン許可リストチェック）の **2 つのミドルウェアがこの値に基づいて動作を制御します**。Bearer クライアントは認証情報を自動的に付与しないため悪意あるページから操作させることができないという理由から、この値が `false` の場合、両ミドルウェアは処理をスキップします。したがって、Cookie を運ぶにもかかわらずそれを宣言しないトランスポートは、両方の保護機能を気付かれないまま無効にしてしまいます。

`CompositeTokenTransport` は、**同じエンドポイント上でブラウザーには Cookie 経由で、非ブラウザークライアント（CLI、モバイル、各種サービス）には Bearer 経由で応答するため**のものです。既存のブラウザー向け Bearer ページを移行するためのものではありません（ブラウザーリクエストは常に Cookie の分岐を通り、レスポンスボディからトークンが削除されます）。いずれかのメンバーが Cookie を使用している場合、CSRF 保護とオリジン保護が有効なままになるよう `usesCookies: true` を返します。

## CSRF 対策は 2 つの要素で構成され、どちらも任意です {#csrf-is-two-pieces-and-both-are-optional}

Cookie モードを有効にするだけでは CSRF 保護はオンになりません。次の 2 つを設定する必要があり、デフォルトではどちらも未設定です。

1. `CookieTokenTransport` 上の `csrf` マネージャー。これにより、サインインおよびリフレッシュのたびに `issue()` が CSRF Cookie（認証 Cookie とは異なり、クライアントの JS から読み取り可能）を発行し、サインアウト時にクリアします。
2. サーバーにインストールされる `createCsrfMiddleware(...)`。保護された RPC に対してダブルサブミット検証を強制します。

| トランスポートの `csrf` | ミドルウェア | 結果 |
| --- | --- | --- |
| 設定済み | インストール済み | 保護される |
| 設定済み | 未インストール | 誰も検証しない CSRF Cookie が発行される |
| 未設定 | インストール済み | **Cookie 認証されたすべてのリクエストが拒否される** — 送信用の Cookie がまったく発行されないため、検証が常に失敗します |
| 未設定 | 未インストール | **CSRF 保護がない**うえに、警告も出力されない |

3 行目のケースは即座に明確なエラーで失敗するため、まだ安全な状態です。注意すべきなのは 4 行目です。どちらの要素も設定されていない Cookie モードのデプロイは、誰かが悪意のあるページからリクエストを送るまでは完全に正常に動作しているように見えてしまいます。

ミドルウェア自体の判定はフェイルクローズですが、次の 2 つの設定項目は明示的に連携させる必要があります。

1. **本番環境では（CSRF と Origin の両ミドルウェアで）`accessCookieName` を一致させる:** `createCsrfMiddleware` と `createOriginMiddleware` はどちらも `accessCookieName` のデフォルトが `'omni_access'` ですが、`createOmniCookieTransport()` と `createOmniCompositeCookieBearer()` は HTTPS ホスト限定の本番モードでは Cookie にプレフィックスを付けて `'__Host-omni_access'` とします。`accessCookieName` がトランスポートの実際に設定する Cookie 名と一致しない場合、両ミドルウェアはすべてのリクエストを Cookie なしとして扱い、**CSRF 検証と Origin 検証の両方を気付かれないままバイパスしてしまいます**。必ずファクトリから `{ transport, csrf, accessCookieName }` を分割代入で受け取り、同じ `accessCookieName` を両方のミドルウェアに渡してください。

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

   `createOriginMiddleware` は `OriginMiddlewareOptions`（`allowedOrigins: true | string[]`、`exempt?: string[]`、`accessCookieName?: string`（デフォルト `'omni_access'`）、`alwaysEnforce?: boolean`）を受け取り、Cookie 認証されたブラウザーリクエストに `Origin` が欠落している場合はフェイルクローズで拒否します。
2. **`exempt` を明示的に宣言する:** `exempt` のデフォルトは `[]` です（デフォルトではどのメソッドも免除されません）。CSRF Cookie が存在する前のリクエストを受け付ける必要がある未認証の Cookie 発行メソッド（サインイン、リフレッシュ、サインアウトなど）は、明示的に列挙してください。

デフォルトの `alwaysEnforce: false` の場合、`Request` オブジェクトが欠落しているリクエストは空のヘッダーセットを受け取るため（したがって一致するアクセス Cookie が存在しないため）、Bearer クライアントや匿名の呼び出し元と同様に非 Cookie のバイパス経路を通ります。`alwaysEnforce: true` を設定すると、`Request` が欠落している場合に `FORBIDDEN` でフェイルクローズとなり、（オリジンのみを含めトークンのバイト列を含めずに）`auth.csrf_violation` をログに記録します。アクセス Cookie が存在する場合（または `alwaysEnforce: true` の場合）、検証に失敗すると `FORBIDDEN` がスローされ、Bearer トランスポートおよび明示的に `exempt` に指定されたメソッドのみがスキップされます。

## 各モードがクライアントに前提とすること {#what-each-mode-assumes-of-the-client}

Cookie モードでは、JavaScript から読み取れない認証情報をブラウザーが保持します。盗まれる可能性のある `localStorage` 内のトークンがなく、アプリ側で手動でトークンを付与する必要もありません。その代わり、ブラウザーが自動的に認証情報を付与するようになるため、リクエストには CSRF 保護が必要になります。

Bearer モードはその逆のトレードオフです。クライアントがトークンの保存とヘッダーの送信に責任を持ち、自動的に付与される情報がないため CSRF チェックは不要です。
