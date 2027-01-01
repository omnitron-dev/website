---
sidebar_position: 2
id: "ja/titan/best-practices/error-handling"
slug: "/ja/docs/titan/best-practices/error-handling"
title: "エラーハンドリング"
description: "適切な呼び出し元のために、適切な場所で、適切なエラーをスローする方法。"
locale: "ja"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# エラーハンドリング {#error-handling}

3 つのルールと、いくつかのパターンを紹介します。

## ルール 1 — 境界で型付きエラーをスローする {#rule-1--throw-typed-errors-at-the-boundary}

すべての `@Public` メソッドでは、クライアントに可視な失敗に対して（`Errors` 名前空間またはそのサブクラスを介して）`TitanError` をスローする必要があります。HTTP 経由では、ネイティブの `Error` は不透明な `500 INTERNAL_ERROR` になり、バイナリトランスポート（WebSocket、TCP、Unix）経由では、生のメッセージが msgpack ext `126` を通じてネットワーク上を流れます。`TitanError` をスローすることで、すべてのトランスポートで一貫した意図的なコントラクトをクライアントに提供できます。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

フレームワークはコード、ステータス、詳細情報をネットワーク越しに保持します。クライアントは `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` で判定し、型付きエラーに応じた処理を行えます。

## ルール 2 — 処理できないエラーはキャッチしない {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

この場合、呼び出し元には 2 つの異なる理由（データがない、または失敗した）で `null` が返ることになります。上流での失敗が見えなくなってしまいます。

より良い実装は次のとおりです。

```typescript
return await this.upstream.fetch();   // let the error propagate
```

あるいは、フォールバックが必要な場合は次のようにします。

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

処理できるエラーだけをキャッチし、処理できないものは再スローしてください。

## ルール 3 — 失敗モードは明示的にする {#rule-3--failure-modes-should-be-explicit}

複数の理由で失敗する可能性があるメソッドでは、異なる `ErrorCode` 値でそれらを通知する必要があります。呼び出し元はメッセージをパースするのではなく、コードに基づいて分岐します。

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

クライアントはエラーコードをチェックする（または `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')` を使用する）ことでエラーを判別します。

## パターン {#patterns}

### サードパーティのエラーをラップする {#wrap-third-party-errors}

外部ライブラリは独自のエラークラスをスローします。残りのコード（およびクライアント）が Titan のエラーを受け取れるように、境界でそれらをラップしてください。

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

モダンな JavaScript のエラーは `cause` をサポートしています。`Errors.internal` は第 2 引数として元のエラーを受け取るため、根本的な原因を失うことなく失敗をチェーンできます。

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### バリデーションエラーとビジネスエラーを区別する {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

どちらも「ユーザーエラー」のように見えますが、意味は異なります。

### ドメインエラーを一元化する {#centralise-domain-errors}

モジュールごとにエラー定義をまとめることで、重複を減らせます。

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

どこからでもスローできます。

```typescript
throw usersErrors.notFound(id);
```

## エラーのロギング {#logging-errors}

エラーをどう扱うかを決定する境界でログを記録し、コールスタックのあらゆる階層で記録しないようにしてください。

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

1 つのエラーにつきログは 1 回にします。1 つのエラーに対して複数行のログが出力されると、調査が困難になります。

## アンチパターン（まとめ） {#anti-patterns-consolidated}

- **汎用の `Error`。** コードもステータスも構造もなく、500 エラーになります。常に `Errors` 名前空間を使用してください。
- **キャッチして握りつぶす（Catch-and-swallow）。** 失敗を隠蔽し、静かに誤ったデータを返すバグを引き起こします。処理できないエラーは再スローしてください。
- **キャッチしてログを出し再スローする（Catch-and-log-and-rethrow）。** ログ出力が二重になり、価値を生みません。最も外側のレイヤーでログを出し、内部ではスローに徹してください。
- **多態的な戻り値（Polymorphic returns）。** `Promise<User | Error>` のような戻り値は、呼び出し元に結果の型チェックを強います。エラーはスローし、失敗の通知はフレームワークに任せてください。
