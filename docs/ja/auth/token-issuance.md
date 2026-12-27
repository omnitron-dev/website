---
sidebar_position: 8
id: "ja/auth/token-issuance"
slug: "/ja/docs/auth/token-issuance"
title: "トークンの発行とトランスポート"
description: "署名済みトークンを Netron クライアントへ届ける方法と、以降のリクエストでサーバーがそれを検証する方法を選択します。"
locale: "ja"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# トークンの発行とトランスポート {#token-issuance-transports}

サインイン成功後にトークンをどこへ渡すかは、サービス層ではなく**トランスポート**の判断事項です。トークンをクライアントが保存するためにレスポンスボディで返す場合でも、クライアントからは見えない `HttpOnly` Cookie で返す場合でも、同じ `signin` ハンドラーがそのまま機能します。

サービスコードは*何を*発行するかを指定し、設定された `ITokenTransport` が*どのように*クライアントへ届けるかを決定します。

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## 発行 {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Cookie モードであっても、上記のとおりレスポンスボディにトークンを含めて返してください。**Cookie モードではシリアライズ前にボディからトークンが取り除かれ**、Bearer モードではボディがそのまま維持されます。両方のモード向けにハンドラーを一度だけ書くことが目的です。ボディからトークンを省略したハンドラーは Bearer モードへ切り替えられず、`issueTokens` を省略したハンドラーは Cookie モードへ切り替えられません。

`issueTokens` はべき等であり、1 つのリクエスト内で最後に呼ばれたものが有効になります。

## クリア {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Cookie モードでは、登録されているすべての Cookie に対して `Max-Age=0` を出力します。Bearer モードでは何も行いません（クライアント側で自身のストレージをクリアします）。

## Cookie の読み取り {#reading-a-cookie-back}

`readRequestCookie(name)` は**現在のリクエストの `Cookie` ヘッダー**から値を読み取り、ヘッダー自体または該当する Cookie が存在しない場合は `null` を返します。クライアントがボディに含めない値をサービスコードから参照するための、唯一サポートされている方法です。

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

このフォールバック順序は意図的なものです。明示的なボディの値が優先されるため、同じハンドラーで Bearer クライアントにも対応できます。一方、ボディに何も含めない Cookie モードのクライアントに対しては Cookie から値を取得します。

## コンテキストの取得方法 {#how-the-context-is-found}

どちらのヘルパーも `AsyncLocalStorage` を使用して現在のリクエストのメタデータへアクセスするため、`@Public` メソッドがフレームワークのコンテキスト引数を受け取る必要は**ありません**。HTTP トランスポートが、すべてのハンドラー呼び出しの周囲でこのフレームを開きます。

そのようなフレームの外側（ヘルパーを直接呼び出すユニットテストや、独自のコンテキストを保持するミドルウェアなど）では、コンテキストを明示的に渡してください。

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

アンビエントフレームも明示的なコンテキストもない状態でいずれかを呼び出すと**例外がスローされ**、解決策となる 2 つの方法が示されます。黙って何もしないままにはなりません。たとえばサインアウト時に黙って失敗すると、ユーザーはセッションが閉じられたと思い込んでしまうためです。

## トランスポート {#the-transports}

`Netron.tokenTransport` のデフォルトは `BearerTokenTransport` です。

| トランスポート | `usesCookies` | `extract` の読み取り対象 | `issue` の書き込み内容 |
| -------------- | ------------- | ------------------------ | ---------------------- |
| `bearer` | `false` | `Authorization` ヘッダー | なし — トークンはボディに含まれます |
| `cookie` | `true` | `Cookie` ヘッダー | `Set-Cookie`（ボディからはトークンを除去） |
| `composite` | いずれかが `true` の場合 | 両方を順に読み取り | 委譲 |

`usesCookies` は単なる飾りではありません。**2 つのミドルウェアがこれを判定条件にしています** — CSRF ダブルサブミットチェックとオリジンチェックです。どちらも `usesCookies` が false の場合はスキップされます。これは、Bearer クライアントは何も自動添付しないため、悪意のあるページから操作を実行させられることがないという前提に基づいています。したがって、Cookie を運ぶにもかかわらずそれを宣言しないトランスポートは、両方の保護機能を黙って無効にしてしまうことになります。

`composite` は移行用途のために存在します。クライアントの移行中は両方の方式を受け入れ、その後一方を廃止できます。いずれかのメンバーで `usesCookies` が true であれば `true` を返すため、必要な片方だけでなく移行期間全体を通じて CSRF チェックが有効のまま維持されます。

## CSRF 対策は 2 つの要素で構成され、どちらも任意 {#csrf-is-two-pieces-and-both-are-optional}

Cookie モードを有効にしただけでは、CSRF 保護は自動的にオンになりません。次の 2 つを設定する必要があり、どちらもデフォルトでは未設定です。

1. `CookieTokenTransport` 上の `csrf` マネージャー。これにより、サインインおよびリフレッシュのたびに `issue()` が CSRF Cookie（認証用 Cookie とは異なり、クライアント JS から読み取り可能）を発行し、サインアウト時にクリアするようになります。
2. サーバーに組み込まれた `createCsrfMiddleware(...)`。保護対象の RPC に対してダブルサブミットを強制します。

| トランスポートの `csrf` | ミドルウェア | 結果 |
| --- | --- | --- |
| 設定済み | 組み込み済み | 保護される |
| 設定済み | 未設定 | 誰も検証しない CSRF Cookie が発行される |
| 未設定 | 組み込み済み | **Cookie 認証のリクエストがすべて拒否される** — 送信すべき Cookie が一切発行されないため、検証が常に失敗する |
| 未設定 | 未設定 | **CSRF 保護が一切行われず**、警告も出ない |

3 行目は即座に明確なエラーとして失敗するため、問題に気づきやすいケースです。注意すべきなのは 4 行目です。どちらの要素も設定されていない Cookie モードのデプロイは、誰かが悪意のあるページを向けるまで何事もなく完璧に動作しているように見えます。

ミドルウェア自身の判断はすべてフェイルクローズです。`Request` オブジェクトが欠落しているリクエストには、バイパスを許すのではなく空のヘッダーセットが割り当てられます。検証に失敗すると `FORBIDDEN` がスローされ、トークンのバイト列を含めずにオリジン情報のみを伴って `auth.csrf_violation` がログに記録されます。CSRF が適用できないケース、すなわち Bearer トランスポート、除外リスト（サインイン、リフレッシュ、サインアウト — まだ Cookie を持たない呼び出し）、およびアクセス Cookie を一切持たないリクエスト（Bearer または匿名リクエスト）の場合にのみスキップされます。

## 各モードがクライアントに求める前提 {#what-each-mode-assumes-of-the-client}

Cookie モードは、JavaScript から読み取れない認証情報をブラウザーが保持することを意味します。盗まれる可能性のあるトークンを `localStorage` に置く必要がなく、アプリケーションが手作業でトークンを添付する必要もありません。その代わり、ブラウザーが自動的に認証情報を添付するようになるため、リクエストには CSRF 保護が必要になります。

Bearer モードはその逆のトレードオフです。トークンの保存とヘッダーの送信はクライアント側の責任となり、何も自動添付されないため CSRF チェックは不要です。
