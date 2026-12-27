---
sidebar_position: 2
id: "ja/titan/best-practices/error-handling"
slug: "/ja/docs/titan/best-practices/error-handling"
title: "エラーハンドリング"
description: "適切な場所で、適切な呼び出し元に向けて、適切なエラーを送出する方法。"
locale: "ja"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# エラーハンドリング {#error-handling}

3 つのルールと、いくつかの実践パターンを紹介します。

## ルール 1 — 境界で型付きエラーを送出する {#rule-1--throw-typed-errors-at-the-boundary}

すべての `@Public` メソッドでは、クライアントに公開する失敗に対して（`Errors` 名前空間またはそのサブクラスを介して）`TitanError` を送出してください。ネイティブの `Error` は `INTERNAL_ERROR`（ステータス 500）に変換されるため、クライアントには中身が不明瞭なサーバーエラーとして見えてしまいます。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

フレームワークはワイヤ越しにコード、ステータス、詳細情報を保持します。クライアント側では `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` のように判定し、型付きエラーに応じた処理を行えます。

## ルール 2 — 処理できないエラーをキャッチしない {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

この実装では、呼び出し元に返される `null` が 2 通りの異なる理由（データが存在しないのか、失敗したのか）を意味することになり、上流の障害が見えなくなってしまいます。

改善例：

```typescript
return await this.upstream.fetch();   // let the error propagate
```

あるいは、フォールバックが必要な場合：

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

処理できるエラーだけをキャッチし、処理できないエラーは再送出してください。

## ルール 3 — 失敗モードを明示する {#rule-3--failure-modes-should-be-explicit}

複数の理由で失敗し得るメソッドは、それぞれ異なる `ErrorCode` 値で通知するべきです。呼び出し元はメッセージを解析するのではなく、コードに基づいて分岐します。

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

クライアントはエラーコードを確認する（または `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')` を使用する）ことで失敗理由を判別します。

## パターン {#patterns}

### サードパーティのエラーをラップする {#wrap-third-party-errors}

外部ライブラリは独自のエラークラスを送出します。コードの残りの部分やクライアントからは Titan のエラーとして見えるように、境界でそれらをラップしてください：

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### cause フィールドを活用する {#use-the-cause-field}

モダンな JavaScript のエラーは `cause` をサポートしています。`Errors.internal` は第 2 引数に元のエラーを受け取るため、根本原因を失うことなく失敗を連鎖させることができます：

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### バリデーションエラーとビジネスエラーを区別する {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

どちらも「ユーザーエラー」に見えますが、意味合いは異なります。

### ドメインエラーを一元化する {#centralise-domain-errors}

モジュール単位でエラー定義をまとめることで、重複を減らせます：

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

どこからでも送出できます：

```typescript
throw usersErrors.notFound(id);
```

## エラーのロギング {#logging-errors}

コールスタックのあらゆる階層ではなく、エラーをどう扱うかを決定する境界でログに記録してください。

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

1 つのエラーにつきログは 1 回だけ出力します。同じエラーに対して複数行のログが出力されると、調査が煩雑になります。

## アンチパターン（まとめ） {#anti-patterns-consolidated}

- **汎用の `Error`：** コードもステータスも構造もなく、500 エラーになります。常に `Errors` 名前空間を使用してください。
- **キャッチして握りつぶす：** 失敗を隠蔽し、気づきにくい不正データのバグを生み出します。処理できないものは再送出してください。
- **キャッチしてログを出し再送出する：** ログ出力が重複するだけで価値がありません。最も外側の階層でログを出力し、内部では送出に徹してください。
- **多態的な戻り値：** `Promise<User | Error>` のような戻り値は、呼び出し元に結果の型チェックを強います。エラーは送出し、失敗の通知はフレームワークに委ねてください。
