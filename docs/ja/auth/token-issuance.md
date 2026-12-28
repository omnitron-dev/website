---
sidebar_position: 8
id: "ja/auth/token-issuance"
slug: "/ja/docs/auth/token-issuance"
title: "トークン発行とトランスポート"
description: "署名済みトークンを Netron クライアントへ届ける方法と、後続のリクエストでサーバーがトークンを検証する方法を選択します。"
locale: "ja"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# トークン発行とトランスポート {#token-issuance-transports}

サインイン成功後にトークンをどこへ送るかはサービス側の決定ではなく、**トランスポート**の決定事項です。クライアントが保存するためにレスポンスボディで送信する場合でも、クライアントからは見えない `HttpOnly` Cookie で送信する場合でも、同じ `signin` ハンドラーがそのまま機能します。

サービスコードは*何を*発行するかを指定し、設定された `ITokenTransport` がそれを*どのように*クライアントへ届けるかを決定します。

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

`@omnitron-dev/titan-auth` を使用するアプリケーション構成向けに、このパッケージは `createOmniCookieTransport` と `createOmniCompositeCookieBearer` もエクスポートしています（本番環境で `secure: false` が設定されている場合は即座に失敗し、ホスト限定 HTTPS 本番モードでは `__Host-` プレフィックス — `__Host-omni_access` / `__Host-omni_refresh` — を自動的に付与します）。トークン以外の補助的な Cookie には `issueCookie` と `clearCookie` を使用し、ハンドラー内で受信リクエストのオリジンを検査するには `readRequestOrigin` を使用してください。

## トークンの発行 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Cookie モードであっても、上記のコードのようにボディにトークンを含めて返してください。**Cookie モードではシリアライズ前にボディからトークンが取り除かれます**。一方、Bearer モードではボディはそのまま残されます。両方のモード向けにハンドラーを一度だけ記述することが重要であり、ボディからトークンを省略したハンドラーは Bearer モードへ切り替えられず、`issueTokens` を省略したハンドラーは Cookie モードへ切り替えられません。

`issueTokens` は冪等であり、1 つのリクエスト内で最後の呼び出しが優先されます。

## トークンのクリア {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie モードでは、登録されているすべての Cookie に対して `Max-Age=0` が出力されます。Bearer モードでは何も行われません — クライアント側で自身のストレージをクリアします。

## Cookie の読み取り {#reading-a-cookie-back}

`readRequestCookie(name)` は**現在のリクエストの `Cookie` ヘッダー**から値を読み取り、ヘッダーまたは該当する Cookie が存在しない場合は `null` を返します。クライアントがボディに含めない値をサービスコードから参照するための、唯一サポートされている方法です。

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

このフォールバック順は意図的な設計です。同じハンドラーで Bearer クライアントにも対応できるよう明示的なボディの値が優先され、ボディに何も含まれない Cookie モードのクライアントに対しては Cookie の値が使用されます。

## コンテキストの取得方法 {#how-the-context-is-found}

どちらのヘルパーも `AsyncLocalStorage` を使用して現在のリクエストのメタデータにアクセスするため、`@Public` メソッドがフレームワークのコンテキスト引数を受け取る必要は**ありません**。HTTP トランスポートが、すべてのハンドラー呼び出しの前後でこのフレームを開きます。

ユニットテストからヘルパーを直接呼び出す場合や、独自のコンテキストを保持するミドルウェアなど、そのようなフレームの外側では、コンテキストを明示的に渡してください。

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

周囲のフレームも明示的なコンテキストもない状態でいずれかのヘルパーを呼び出すと、2 つの解決方法を明示したうえで**例外がスローされます**。何もせず静かに処理をスキップすることはありません。サインアウト時に黙ってスキップしてしまうと、ユーザーが終了したと思っているセッションが残ってしまうためです。

## トランスポートの種類 {#the-transports}

`Netron.tokenTransport` のデフォルトは `BearerTokenTransport` です。

| トランスポート | `usesCookies` | `extract` の読み取り元 | `issue` の書き込み先 |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer` | `false` | `Authorization` ヘッダー | なし — ボディがトークンを保持します |
| `cookie` | `true` | `Cookie` ヘッダー | `Set-Cookie` へ書き込み、ボディから削除します |
| `composite` | `true`（いずれかのメンバーが Cookie を使用する場合） | リクエストごとに Cookie または Bearer | `isBrowserRequest(req)` によりリクエストごとに **1 つ**のチャネルを選択します。ブラウザーリクエスト（`Origin` または `Sec-Fetch-Site` が存在する、あるいは `req === undefined`）では `Set-Cookie` のみを使用してボディからトークンを削除します。非ブラウザークライアント（CLI、モバイル、サーバー間通信）では Cookie なしで Bearer ボディのみを使用します |

`usesCookies` は単なる飾りではありません。**2 つのミドルウェアがこの値で動作を切り替えます** — `createCsrfMiddleware`（CSRF ダブルサブミットチェック）と `createOriginMiddleware`（オリジン許可リストチェック）です。Bearer クライアントは何も自動添付しないため悪意あるページから操作させることができないという理由から、この値が false の場合はどちらもスキップされます。そのため、Cookie を扱うにもかかわらずそれを宣言しないトランスポートは、両方の保護機能を黙って無効化してしまうことになります。

`CompositeTokenTransport` は、**同じエンドポイント上でブラウザーには Cookie 経由で、非ブラウザークライアント（CLI、モバイル、サービス）には Bearer 経由で提供するためのもの**であり、既存のブラウザー向け Bearer ページを移行するためのものではありません（ブラウザーリクエストは常に Cookie 分岐を通り、レスポンスボディからトークンが取り除かれます）。いずれかのメンバーが Cookie を使用していれば常に `usesCookies: true` を報告するため、CSRF およびオリジンの保護が有効に保たれます。

## CSRF 対策は 2 つの要素で構成され、どちらも任意です {#csrf-is-two-pieces-and-both-are-optional}

Cookie モードを有効にするだけでは、CSRF 保護は有効になりません。次の 2 つを設定する必要があり、デフォルトではどちらも未設定です。

1. `CookieTokenTransport` 上の `csrf` マネージャー。これにより `issue()` がサインインとリフレッシュのたびに CSRF Cookie（認証 Cookie とは異なり、クライアント側の JS から読み取り可能）を発行し、サインアウト時にクリアするようになります。
2. サーバーにインストールされた `createCsrfMiddleware(...)`。保護対象の RPC に対してダブルサブミットを強制します。

| トランスポート `csrf` | ミドルウェア | 結果 |
| --- | --- | --- |
| 設定済み | インストール済み | 保護されます |
| 設定済み | 未設定 | 誰も検証しない CSRF Cookie が発行されます |
| 未設定 | インストール済み | **Cookie 認証を用いるすべてのリクエストが拒否されます** — 送信用の Cookie が発行されないため、検証が常に失敗します |
| 未設定 | 未設定 | **CSRF 保護がなく**、警告も出ません |

3 行目のケースは即座に明確なエラーで失敗するため望ましい挙動です。注意すべきなのは 4 行目です。どちらの要素も設定されていない Cookie モードのデプロイメントは、誰かが悪意あるページからアクセスを仕掛けるまで何の問題もなく動作しているように見えます。

ミドルウェア自体の判定はフェイルクローズですが、明示的に設定しなければならない項目が 2 つあります。

1. **本番環境で `accessCookieName` を一致させる:** `createCsrfMiddleware` は `accessCookieName` のデフォルトを `'omni_access'` としていますが、`createOmniCookieTransport()` は HTTPS ホスト限定の本番モードでは Cookie にプレフィックスを付けて `'__Host-omni_access'` にします。トランスポートが実際に設定する Cookie 名と `accessCookieName` が一致しない場合、`hasAccessCookie` が `false` と評価され、ミドルウェアはすべてのリクエストを Cookie なしとして扱うため、**すべてのリクエストで CSRF 検証が静かにバイパスされます**。必ずトランスポートが使用する正確なアクセス Cookie 名を `createCsrfMiddleware({ accessCookieName, ... })` に渡してください。
2. **`exempt` を明示的に宣言する:** `exempt` のデフォルトは `[]` です（デフォルトで除外されるメソッドはありません）。CSRF Cookie が存在する前にリクエストを受け付ける必要がある未認証の Cookie 発行メソッド（サインイン、リフレッシュ、サインアウトなど）は明示的にリストへ指定してください。

`Request` オブジェクトが欠落しているリクエストはバイパスされず空のヘッダーセットが渡されます。検証に失敗すると `FORBIDDEN` がスローされ、トークンバイトを含めずにオリジンとともに `auth.csrf_violation` がログに記録されます。スキップされるのは、Bearer トランスポート、明示的に `exempt` に指定されたメソッド、および一致するアクセス Cookie なしで到着したリクエスト（Bearer または匿名の呼び出し元）のみです。

## 各モードにおけるクライアント側の前提 {#what-each-mode-assumes-of-the-client}

Cookie モードでは、JavaScript から読み取れない認証情報をブラウザーが保持します。つまり、盗まれる恐れのある `localStorage` 内のトークンがなく、アプリ側で手動でトークンを添付する必要もありません。その代わり、ブラウザーが自動的に認証情報を添付するようになるため、リクエストには CSRF 保護が必要になります。

Bearer モードはその逆のトレードオフです。クライアントがトークンの保存とヘッダーの送信に責任を持ちますが、自動的に添付されるものがないため CSRF チェックは不要です。
