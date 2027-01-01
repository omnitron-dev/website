---
sidebar_position: 3
id: "ja/titan/validation/error-handling"
slug: "/ja/docs/titan/validation/error-handling"
title: "バリデーションエラー処理"
description: "バリデーション失敗時にクライアントへ返される内容と、その整形方法について説明します。"
locale: "ja"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# バリデーションエラー処理 {#validation-error-handling}

バリデーションの失敗は、どのレイヤーで実行されたかによって次のいずれかのエラー形式を取ります。

- **Netron RPC の自動 `@Contract` 入力バリデーション（`validateMethodInput`）** は、`code: ErrorCode.INVALID_ARGUMENT`（`400`）、`message: 'Input validation failed'` を持つ `TitanError` をスローし、`NODE_ENV === 'development'` の場合**のみ** `details.fields` を設定します（本番環境ではスキーマの露出を防ぐため、最小限の詳細のみが含まれます）。
- **`ValidationEngine` / `ValidationMiddleware`（`@Validate` または `@Contract` を明示的にラップする場合）** は、構造化されたフィールドごとのエラーを含む `ValidationError`（ステータス `422`）をスローします。

このページでは、これら両方のエラー形式と、クライアント向けのバリデーションメッセージをカスタマイズする方法について説明します。

## デフォルトのエラー形式 {#default-error-shape}

### Netron RPC の自動 `@Contract` 失敗（`400 INVALID_ARGUMENT`） {#automatic-netron-rpc-contract-failure-400-invalidargument}

Netron の組み込み RPC ディスパッチャーが無効な `@Contract` の `input` 引数を拒否すると、クライアントは `ValidationError`（`422`）ではなく `TitanError`（`400`）を受け取ります。

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `@omnitron-dev/titan/errors` および `ValidationMiddleware` の `ValidationError`（`422`） {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

正規の `ValidationError`（`@omnitron-dev/titan/errors` からエクスポート）は `TitanError` を継承しているため、他のエラーと同様に `code` / `httpStatus` / `details` を保持します。バリデーションの問題点は `details.errors` に格納され、各問題の位置は**ドット区切りの文字列 `path`** として表されます。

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

> `@omnitron-dev/titan/validation` の軽量な `ValidationError`（`ValidationEngine` が使用）は異なります。こちらでは、`code` は文字列 `'VALIDATION_ERROR'`、`statusCode` は `422` であり、`toJSON()` は `{ code, message, errors }` を出力します。いずれの場合も、問題点は `fields` ではなく `errors` 配列として公開されます。

ステータスコード `422` は、「構文的には正しいが意味的に誤っている」ことを表す REST の慣例に従っています。パース自体に失敗するリクエスト（不正な形式の msgpack、未知のサービスなど）に対しては、フレームワークは `400` を使用します。

## クライアント側での処理 {#on-the-client-side}

サービスが正規の `ValidationError` をスローする場合や `ValidationMiddleware` でラップしている場合の `ValidationError`（`422`）と、Netron の自動 `@Contract` 入力チェックが呼び出しを拒否する場合の `ErrorCode.INVALID_ARGUMENT`（`400`）の両方を確認してください。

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

サービスが `@omnitron-dev/titan/errors` の正規の `ValidationError`（または Netron の自動 `@Contract` チェックによる `TitanError`）をスローすると、Netron は `TitanError` をシリアライズしてバイナリピア上で復元し（HTTP 上では HTTP ステータスと JSON ボディにマッピングし）、`code`、`httpStatus`、および `details` を保持します。

:::caution{title="プロセス内の二重クラスの落とし穴"}
**プロセス内**で `ValidationEngine` や `ValidationMiddleware`（`@Validate` / `@Contract` をラップしている場合）からバリデーションエラーをキャッチすると、スローされるオブジェクトは `@omnitron-dev/titan/errors` の `TitanError` サブクラス**ではなく**、`@omnitron-dev/titan/validation` の軽量な `ValidationError` になります。プロセス内で `/errors` のクラスに対して `e instanceof ValidationError` をテストすると `false` が返ります。`@omnitron-dev/titan/validation` から対応する `ValidationError` をインポートするか、`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR` を確認してください。
:::

## 構造化されたフィールドエラー {#structured-field-errors}

`validationErrors`（`details.errors` にミラーリングされます）の各エントリは次のとおりです。

| フィールド | 型 | 意味 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 不正なフィールドへのドット区切りパス（`'address.zip'`） |
| `message` | `string` | 人間が読めるメッセージ（Zod または上書き設定による） |
| `code` | `string` | Zod の issue コード（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 期待されていた値（該当する場合） |
| `received` | `unknown?` | 実際に受け取った値（該当する場合） |

`path` は Zod の issue パスを `.` で結合して構築されるため、ネストされたフィールドは `'address.zip'` のように表記されます。フロントエンドのフォームでそのまま利用できます。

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

Zod を使用したフィールドごとのメッセージ指定：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

または、カスタムエラーマップを使用したグローバル設定：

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

正規の `ValidationError` には、一般的な形式への変換やフィールドごとのクエリを行うためのヘルパーメソッドが用意されています。

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（`getSimpleFormat` / `getDetailedFormat` は、API レスポンスボディに含める形式としても適しています。）

## バリデーションエラーとドメインエラー {#validation-vs-domain-errors}

次の 2 つのエラーカテゴリは混同しやすいため注意が必要です。

- **`ValidationError`** — 入力がスキーマに一致しません。ステータスは 422 です。クライアントは入力を修正する必要があります。
- **競合 / ドメインエラー** — 入力はスキーマに一致していますが、適用できません（メールアドレスがすでに使用されている、注文がすでに発送済みであるなど）。ステータスは 409 で、`Errors.conflict(...)`（`ErrorCode.CONFLICT` を持つ `TitanError`）または `DomainError` によってスローされます。クライアントは別の入力で再試行するか、ドメイン固有のメッセージを表示する必要があります。

適切なエラーを使い分けてください。「メールアドレスがすでに使用されている」場合に `ValidationError` をスローすると、クライアントに「メールアドレスの形式が不正である」と伝えてしまうことになり、適切ではありません。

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

- **`ValidationError` をキャッチして `Error` として再スローする。** 構造化された詳細情報が失われ、クライアントには内容不明の 500 エラーが返されます。
- **メソッド本体内で手動でバリデーションを行う。** 事前コンパイル済みバリデーターのパフォーマンス上の利点が失われ、スキーマが重複します。`@Validate` または `@Contract` を使用してください。
- **バリデーションエラーを正常系の値として返す。** `errors` 配列を含む 200 レスポンスを返すと、クライアントは HTTP ステータスとボディの両方を確認しなければならなくなります。エラーをスローし、フレームワークに失敗を通知させてください。

→ [バリデーションの概要](./overview.md) に戻る。

## 拒否された HTTP アップロード {#rejected-http-uploads}

ネイティブ Node HTTP トランスポートは、宣言された長さまたはストリームされたボディが `maxRequestSize` を超えた場合、サービスを呼び出す前に相関付けられた `413` を返します。その際、残りの入力はチャンクを保持せずに破棄されます。拒否応答を送信した直後にソケットを閉じると、送信中のアップロードがリセットされ、クライアントが HTTP レスポンスではなく `EPIPE` や `ECONNRESET` を受け取る可能性があります。そのため、トランスポートは要求されたクローズを実行する前に、レスポンスとリクエストの双方向の完了を待機します。

拒否されたアップロードも引き続き `requestTimeout` によって制限されます。通常のリクエスト実行でこのタイムアウトが明示的に無効化されている場合でも、デフォルトの 30 秒が拒否されたボディの破棄処理の上限として適用されます。アップロードを完了しないクライアントが、拒否されたリクエストを無期限に維持し続けることはできません。アドミッション制限とサービスのバリデーションはそれぞれ独立しています。
