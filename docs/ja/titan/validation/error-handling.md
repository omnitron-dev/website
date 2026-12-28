---
sidebar_position: 3
id: "ja/titan/validation/error-handling"
slug: "/ja/docs/titan/validation/error-handling"
title: "バリデーションエラーのハンドリング"
description: "バリデーション失敗時にクライアントが受け取る内容と、その整形方法。"
locale: "ja"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# バリデーションエラーのハンドリング {#validation-error-handling}

バリデーションに失敗すると、フレームワークは `ValidationError` をスローします。クライアントは、ネットワーク越しに同じペイロードを持つ同じクラスを受け取ります。このページでは、エラーに含まれる内容と、クライアント向けの形式をカスタマイズする方法について説明します。

## デフォルトのエラー形式 {#default-error-shape}

正規の `ValidationError`（`@omnitron-dev/titan/errors` から提供）は `TitanError` を継承しているため、他のエラーと同様に `code` / `httpStatus` / `details` を持ちます。バリデーションの問題は `details.errors` に格納され、各問題の位置は**ドット区切りの文字列 `path`** で表されます。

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

> `@omnitron-dev/titan/validation` から提供される軽量の `ValidationError`（`ValidationEngine` で使用）は異なります。そちらでは、`code` が文字列 `'VALIDATION_ERROR'`、`statusCode` が `422` であり、`toJSON()` は `{ code, message, errors }` を返します。どちらも `fields` ではなく `errors` 配列に問題を公開します。

ステータスコード `422` は、「構文的には正しいが意味的に誤っている」ことを示す REST の慣例に従っています。パース自体に失敗するリクエスト（不正な形式の msgpack、未知のサービスなど）には、フレームワークは `400` を使用します。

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

エラーはネットワーク越しに保持されます。Netron が `TitanError` をシリアライズし、同じクラスとして再構築するため（クラス階層は `@omnitron-dev/netron-protocol` 経由で共有されます）、`code`、`httpStatus`、`details` は損なわれずにそのまま維持されます。

:::caution{title="プロセス内での二重クラスに関する注意点"}
（Netron のネットワークデシリアライズを介さずに）**プロセス内**でバリデーションエラーをキャッチする場合、`ValidationEngine`、`@Validate`、および `@Contract` がスローするのは `@omnitron-dev/titan/validation` の軽量な `ValidationError` であり、`@omnitron-dev/titan/errors` の `TitanError` サブクラス**ではありません**。プロセス内で `/errors` 側のクラスに対して `e instanceof ValidationError` を判定すると `false` になります。`@omnitron-dev/titan/validation` から対応する `ValidationError` をインポートするか、`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR` を確認してください。
:::

## 構造化されたフィールドエラー {#structured-field-errors}

`validationErrors` 内の各エントリ（`details.errors` にも同様に反映されます）：

| フィールド | 型         | 意味                                                     |
| ---------- | ---------- | -------------------------------------------------------- |
| `path`     | `string`   | 不正なフィールドへのドット区切りパス（`'address.zip'`）  |
| `message`  | `string`   | 人間が読めるメッセージ（Zod またはオーバーライドから生成） |
| `code`     | `string`   | Zod のイシューコード（`invalid_format`、`too_small`）    |
| `expected` | `unknown?` | 期待されていた値（該当する場合）                         |
| `received` | `unknown?` | 実際に受け取った値（該当する場合）                       |

`path` は Zod のイシューパスを `.` で結合して構築されるため、ネストされたフィールドは `'address.zip'` のような表記になります。フロントエンドのフォームでそのまま利用できます：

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

Zod を使ったフィールド単位のメッセージ設定：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

またはカスタムエラーマップによるグローバルな設定：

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

## クライアント形式への変換 {#translating-to-client-formats}

正規の `ValidationError` には、一般的な形式への変換やフィールド単位のクエリのためのヘルパーメソッドが用意されています：

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（API レスポンスボディに含める形式としても、`getSimpleFormat` / `getDetailedFormat` が適しています。）

## バリデーションエラーとドメインエラーの違い {#validation-vs-domain-errors}

混同しやすい 2 つのエラーカテゴリがあります：

- **`ValidationError`** — 入力がスキーマに一致しない場合です。ステータスは 422 になります。クライアントは入力内容を修正する必要があります。
- **競合 / ドメインエラー** — 入力はスキーマに一致しているものの、適用できない場合です（メールアドレスが既に使用されている、注文が既に発送済みなど）。ステータスは 409 になり、`Errors.conflict(...)`（`ErrorCode.CONFLICT` を持つ `TitanError`）または `DomainError` によってスローされます。クライアントは別の入力で再試行するか、ドメイン固有のメッセージを表示する必要があります。

両者を適切に使い分けてください。「メールアドレスが既に使用されている」場合に `ValidationError` をスローすると、クライアントに対して「メールアドレスの形式が不正である」と伝えることになり、誤りです。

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

- **`ValidationError` をキャッチして `Error` として再スローする。** 構造化された詳細情報が失われ、クライアントには内容不明な 500 エラーが返ってしまいます。
- **メソッド本体で手動バリデーションを行う。** 事前コンパイル済みバリデータのパフォーマンス上の利点が失われ、スキーマも重複してしまいます。`@Validate` または `@Contract` を使用してください。
- **バリデーションエラーを成功レスポンスの値として返す。** `errors` 配列を含む 200 レスポンスを返すと、クライアントは HTTP ステータスとボディの両方を確認しなければならなくなります。エラーをスローし、失敗の通知はフレームワークに任せてください。

→ [バリデーションの概要](./overview.md) に戻る。

## 拒否された HTTP アップロード {#rejected-http-uploads}

宣言された長さまたはストリーミングされたボディのいずれかが `maxRequestSize` を超えた場合、ネイティブの Node HTTP トランスポートはサービスを呼び出す前に、関連付けられた `413` を返します。残りの入力はチャンクを保持することなく破棄されます。拒否応答を送信した直後にソケットを閉じると、送信中のアップロードがリセットされ、クライアントが HTTP の結果ではなく `EPIPE` や `ECONNRESET` を受け取る原因となることがあります。そのため、トランスポートは要求されたクローズの前にレスポンス方向とリクエスト方向の両方が完了するまで待機します。

拒否されたアップロードも `requestTimeout` の制限を受けます。通常のリクエスト処理でそのタイムアウトが明示的に無効化されている場合でも、標準の 30 秒のデフォルト値が拒否されたボディの破棄処理に適用されます。アップロードを完了しないクライアントが、その拒否されたリクエストを無期限に維持し続けることはできません。アドミッション制限とサービスバリデーションは、それぞれ独立して動作します。
