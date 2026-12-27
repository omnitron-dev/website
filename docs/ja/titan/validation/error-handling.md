---
sidebar_position: 3
id: "ja/titan/validation/error-handling"
slug: "/ja/docs/titan/validation/error-handling"
title: "バリデーションエラーの処理"
description: "バリデーション失敗時にクライアントが受け取る内容と、そのレスポンス形式のカスタマイズ方法について解説します。"
locale: "ja"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# バリデーションエラーの処理 {#validation-error-handling}

バリデーションに失敗すると、フレームワークは `ValidationError` をスローします。クライアント側もネットワーク越しに同一のペイロードを持つ同じクラスを受け取ります。このページでは、エラーに含まれる内容と、クライアント向けのレスポンス形式をカスタマイズする方法について説明します。

## デフォルトのエラー形式 {#default-error-shape}

`@omnitron-dev/titan/errors` が提供する正規の `ValidationError` は `TitanError` を継承しているため、他のエラーと同様に `code` / `httpStatus` / `details` を保持します。バリデーション上の問題は `details.errors` に格納され、各問題の位置は **ドット区切りの文字列 `path`** で表されます。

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

> `@omnitron-dev/titan/validation` が提供する軽量な `ValidationError`（`ValidationEngine` で使用）は仕様が異なります。こちらでは、`code` は文字列 `'VALIDATION_ERROR'`、`statusCode` は `422` となり、`toJSON()` は `{ code, message, errors }` を出力します。いずれの場合も、問題の配列は `fields` ではなく `errors` というキーで公開されます。

ステータスコード `422` は、「構文的には正しいが意味的に誤っている」ことを示す REST の慣例に従ったものです。そもそもパースに失敗するリクエスト（不正な msgpack や未知のサービスなど）に対しては、フレームワークは `400` を使用します。

## クライアント側での扱い {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

エラーはネットワーク越しにそのまま保持されます。Netron が `TitanError` をシリアライズし、同じクラスとして再構築（リハイドレート）するため（クラス階層は `@omnitron-dev/netron-protocol` を介して共有されています）、`code`、`httpStatus`、`details` が損なわれることなく維持されます。

## 構造化されたフィールドエラー {#structured-field-errors}

`validationErrors`（`details.errors` にも同じ内容が格納されます）の各エントリは次のとおりです。

| フィールド | 型 | 意味 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 不正なフィールドへのドット区切りパス（例: `'address.zip'`） |
| `message` | `string` | 人間が読めるメッセージ（Zod または上書き設定による） |
| `code` | `string` | Zod のイシューコード（`invalid_format`、`too_small` など） |
| `expected` | `unknown?` | 期待されていた値（該当する場合） |
| `received` | `unknown?` | 実際に受け取った値（該当する場合） |

`path` は Zod のイシューパスを `.` で結合して構築されるため、ネストされたフィールドは `'address.zip'` のような形式になります。フロントエンドのフォームではこれをそのまま利用できます。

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

Zod を使ってフィールドごとにメッセージを指定する方法:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

または、カスタムエラーマップを使ってグローバルに設定する方法:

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

正規の `ValidationError` には、一般的な形式への変換やフィールド単位の照会を行うためのヘルパーメソッドが用意されています。

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（API レスポンスボディに含めるデータとしても、`getSimpleFormat` / `getDetailedFormat` が適しています。）

## バリデーションエラーとドメインエラーの使い分け {#validation-vs-domain-errors}

混同しやすい 2 つのエラーカテゴリがあります。

- **`ValidationError`** — 入力がスキーマに一致しない場合です。ステータスは 422 となり、クライアント側で入力を修正する必要があります。
- **競合 / ドメインエラー** — 入力はスキーマに一致しているものの、処理を適用できない場合です（メールアドレスがすでに登録済み、注文がすでに発送済みなど）。ステータスは 409 となり、`Errors.conflict(...)`（`ErrorCode.CONFLICT` を持つ `TitanError`）または `DomainError` によってスローされます。クライアントは別の入力で再試行するか、ドメイン固有のメッセージを表示する必要があります。

目的に応じて適切な方を使用してください。「メールアドレスがすでに登録済み」という状況で `ValidationError` をスローすると、クライアントに「メールアドレスの形式が不正である」と伝えてしまうことになり、適切ではありません。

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

- **`ValidationError` をキャッチして `Error` として再スローする。** 構造化された詳細情報が失われ、クライアントには原因不明の 500 エラーが返ってしまいます。
- **メソッド本体で手動バリデーションを行う。** 事前コンパイル済みバリデータによるパフォーマンス上の利点が失われ、スキーマの重複を招きます。`@Validate` または `@Contract` を使用してください。
- **バリデーションエラーを成功時の戻り値として返す。** `errors` 配列を含む 200 レスポンスを返すと、クライアントは HTTP ステータスとレスポンスボディの両方を確認しなければならなくなります。エラーをスローして、フレームワークに失敗を通知させてください。

→ [バリデーションの概要](./overview.md) に戻る。

## 拒否された HTTP アップロード {#rejected-http-uploads}

ネイティブ Node HTTP トランスポートは、宣言された長さまたはストリーミングされたボディのいずれかが `maxRequestSize` を超えた場合、サービスを呼び出す前に相関付けられた `413` を返します。その際、残りの入力はチャンクを保持することなく破棄されます。拒否レスポンスを送信した直後にソケットを閉じると、送信中のアップロードがリセットされ、クライアント側で HTTP 結果ではなく `EPIPE` や `ECONNRESET` が発生することがあります。そのため、トランスポートは要求されたクローズを行う前に、レスポンス方向とリクエスト方向の両方が完了するのを待ちます。

拒否されたアップロードにも `requestTimeout` による制限が適用されます。通常のリクエスト実行でこのタイムアウトを明示的に無効化している場合でも、拒否されたボディの破棄には通常のデフォルトである 30 秒の制限が適用されます。アップロードを完了しないクライアントが、その拒否済みリクエストを無期限に維持し続けることはできません。アドミッション制限とサービスバリデーションは、引き続き独立して動作します。
