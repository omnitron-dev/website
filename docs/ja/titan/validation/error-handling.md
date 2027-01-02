---
sidebar_position: 3
id: "ja/titan/validation/error-handling"
slug: "/ja/docs/titan/validation/error-handling"
title: "バリデーションエラー処理"
description: "バリデーションが失敗した際にクライアントが受け取る内容と、その整形方法について説明します。"
locale: "ja"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# バリデーションエラー処理 {#validation-error-handling}

バリデーションの失敗は、実行されたレイヤーに応じて次の 2 つのエラー形式のいずれかになります。

- **Netron RPC `@Contract` の自動入力バリデーション（`validateMethodInput`）** は、`code: ErrorCode.INVALID_ARGUMENT`（`400`）、`message: 'Input validation failed'` を持つ `TitanError` をスローし、`NODE_ENV === 'development'` の場合に**のみ** `details.fields` を設定します（本番環境ではスキーマ情報の漏えいを防ぐため、最小限の詳細のみ返します）。
- **`ValidationEngine` / `ValidationMiddleware`（`@Validate` または `@Contract` を明示的にラップする場合）** は、フィールドごとの構造化されたエラーを持つ `ValidationError`（ステータス `422`）をスローします。

このページでは、両方のエラー形式と、クライアント向けのバリデーションメッセージをカスタマイズする方法について説明します。

## デフォルトのエラー形式 {#default-error-shape}

### Netron RPC `@Contract` の自動バリデーション失敗（`400 INVALID_ARGUMENT`） {#automatic-netron-rpc-contract-failure-400-invalidargument}

Netron の組み込み RPC ディスパッチャが無効な `@Contract` の `input` 引数を拒否すると、クライアントは `ValidationError`（`422`）ではなく `TitanError`（`400`）を受け取ります。

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `@omnitron-dev/titan/errors` および `ValidationMiddleware` からの `ValidationError`（`422`） {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

正規の `ValidationError`（`@omnitron-dev/titan/errors` 提供）は `TitanError` を継承しているため、他のエラーと同様に `code` / `httpStatus` / `details` を持ちます。バリデーションの問題点は `details.errors` に格納され、各問題の位置は**ドット区切り文字列の `path`** になります。

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> `@omnitron-dev/titan/validation` の軽量な `ValidationError`（`ValidationEngine` で使用）は仕様が異なります。こちらでは `code` が文字列 `'VALIDATION_ERROR'`、`statusCode` が `422` となり、`toJSON()` は `{ code, message, errors }` を出力します。いずれの場合も、問題点は `fields` ではなく `errors` 配列配下で公開されます。

ステータスコード `422` は、「構文的には正しいが意味的に誤っている」ことを表す REST の慣例に従っています。パース自体に失敗するリクエスト（不正な msgpack や不明なサービスなど）に対しては、フレームワークは `400` を使用します。

## クライアント側での処理 {#on-the-client-side}

`ValidationError`（サービスが正規の `ValidationError` をスローする場合や `ValidationMiddleware` でラップする場合の `422`）と、`ErrorCode.INVALID_ARGUMENT`（Netron の自動 `@Contract` 入力チェックが呼び出しを拒否する場合の `400`）の両方を確認してください。

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

サービスが `@omnitron-dev/titan/errors` の正規の `ValidationError`（または Netron の自動 `@Contract` チェックによる `TitanError`）をスローすると、Netron は `TitanError` をシリアライズしてバイナリピア上で復元します（HTTP の場合は HTTP ステータスと JSON ボディにマッピングします）。その際、`code`、`httpStatus`、`details` は保持されます。

:::caution{title="インプロセスにおける二重クラスの罠"}
`ValidationEngine` または（`@Validate` / `@Contract` をラップする）`ValidationMiddleware` からのバリデーションエラーを**インプロセスで**キャッチする場合、スローされるオブジェクトは `@omnitron-dev/titan/validation` の軽量な `ValidationError` であり、`@omnitron-dev/titan/errors` の `TitanError` サブクラスでは**ありません**。`/errors` のクラスに対して `e instanceof ValidationError` をテストすると、インプロセスでは `false` が返ります。`@omnitron-dev/titan/validation` から一致する `ValidationError` をインポートするか、`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR` を確認してください。
:::

## 構造化されたフィールドエラー {#structured-field-errors}

`validationErrors`（`details.errors` にミラーリングされます）の各エントリは次の形式です。

| フィールド | 型 | 意味 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 不正なフィールドへのドット区切りパス（`'address.zip'`） |
| `message` | `string` | 人間が読めるメッセージ（Zod またはオーバーライドによる） |
| `code` | `string` | Zod の issue コード（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 期待されていた値（該当する場合） |
| `received` | `unknown?` | 実際に受け取った値（該当する場合） |

`path` は Zod の issue パスを `.` で結合して構築されるため、ネストされたフィールドは `'address.zip'` のようになります。フロントエンドのフォームでそのまま利用できます。

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## メッセージのカスタマイズ {#customising-messages}

Zod を使用したフィールドごとのメッセージ設定は次のとおりです。

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

または、カスタムエラーマップを使用してグローバルに設定することもできます。

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## クライアント向け形式への変換 {#translating-to-client-formats}

正規の `ValidationError` には、一般的な形式への変換やフィールドごとのクエリを行うためのヘルパーメソッドがあります。

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（`getSimpleFormat` / `getDetailedFormat` は、API レスポンスボディに含めるのにも適しています。）

## バリデーションエラーとドメインエラーの違い {#validation-vs-domain-errors}

混同しやすい 2 つのエラーカテゴリがあります。

- **`ValidationError`** — 入力がスキーマに一致しない場合です。ステータスは 422 となり、クライアントは入力を修正する必要があります。
- **競合 / ドメインエラー** — 入力はスキーマに一致しているものの、適用できない場合です（メールアドレスがすでに使用されている、注文がすでに発送済みであるなど）。ステータスは 409 となり、`Errors.conflict(...)`（`ErrorCode.CONFLICT` を持つ `TitanError`）または `DomainError` としてスローされます。クライアントは別の入力で再試行するか、ドメインメッセージを表示する必要があります。

適切なエラーを使い分けてください。「メールアドレスはすでに使用されています」という状況で `ValidationError` をスローすると、クライアントに「メールアドレスの形式が不正です」と伝えてしまい、誤った案内になります。

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## アンチパターン {#anti-patterns}

- **`ValidationError` をキャッチして `Error` として再スローする。** 構造化された詳細情報が失われ、クライアントには内容不明な 500 エラーが返されます。
- **メソッド本体内で手動でバリデーションを行う。** 事前コンパイル済みバリデータのパフォーマンス上の利点が失われ、スキーマも重複します。`@Validate` または `@Contract` を使用してください。
- **バリデーションエラーを正常値として返す。** `errors` 配列を含む 200 レスポンスを返すと、クライアントは HTTP ステータスとボディの両方を確認しなければならなくなります。エラーをスローし、失敗の通知はフレームワークに任せてください。

→ [バリデーションの概要](./overview.md) に戻る。

## 拒否された HTTP アップロード {#rejected-http-uploads}

ネイティブ Node HTTP トランスポートは、宣言された長さまたはストリーミングされたボディのいずれかが `maxRequestSize` を超えた場合、サービスを呼び出す前に相関付けられた `413` を返します。その際、チャンクを保持することなく残りの入力を破棄します。拒否レスポンスを送信した直後にソケットを閉じると、送信中のアップロードがリセットされ、クライアントが HTTP 結果の代わりに `EPIPE` または `ECONNRESET` を受け取る可能性があります。そのため、トランスポートは要求されたクローズを行う前にレスポンス方向とリクエスト方向の両方が完了するまで待機します。

拒否されたアップロードは引き続き `requestTimeout` によって制限されます。通常のリクエスト実行でこのタイムアウトが明示的に無効化されている場合でも、デフォルトの 30 秒が拒否されたボディの破棄処理の上限として適用されます。アップロードを完了しないクライアントが、拒否されたリクエストを無期限に維持し続けることはできません。アドミッション制限とサービスバリデーションは引き続き独立して動作します。
