---
sidebar_position: 4
id: "ja/titan/logging/child-loggers"
slug: "/ja/docs/titan/logging/child-loggers"
title: "子ロガー"
description: "サービス、リクエスト、トレースなどのコンテキストをロガーインスタンスにバインドします。"
locale: "ja"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# 子ロガー {#child-loggers}

子ロガー（child logger）とは、追加のコンテキストがバインドされたロガーのことです。子ロガーを通じて出力されるすべてのログ行には、バインドされたフィールドが自動的に付与されます。

これは、呼び出し箇所ごとにフィールドを繰り返し指定することなく、呼び出し単位やリクエスト単位のフィールドを追加するための適切な方法です。

## 子ロガーの作成 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

子ロガーはバインドされたフィールドを常に保持します。ヘルパー関数や他のサービス、キューハンドラーへ渡すことで、その子ロガーを通じたすべてのログ行に同じコンテキストが含まれるようになります。

## サービス単位のバインド {#per-service-binding-automatic}

`LOGGER_TOKEN` 経由で `ILogger` を注入し（`create`、`child`、`setLevel`、`logger` を公開する `ILoggerModule` ファクトリーである `LoggerService` ではありません）、コンストラクタ内でサービス用の子ロガーを一度だけバインドしてください。クラス名の自動バインドは行われません。

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## 呼び出しコンテキストとトレースコンテキストによる呼び出し単位のバインド {#per-call-binding-via-context}

Netron の任意の `@Public()` ハンドラー内では、`getCurrentInvocationContext()`（`@omnitron-dev/titan/netron`）からアクティブな呼び出しコンテキストを、`currentTrace()`（`@omnitron-dev/titan/tracing`）からアクティブなスパンを読み取って、リクエスト単位の子ロガーを作成できます。

| フィールド | 取得元 |
| --------------- | --------------------------------------- |
| `serviceName` | `invocation?.serviceName` |
| `methodName` | `invocation?.methodName` |
| `requestId` | `invocation?.requestId` |
| `peerId` | `invocation?.peerId` |
| `userId` | `invocation?.auth?.userId` |
| `traceId` | `currentTrace()?.traceId` |
| `spanId` | `currentTrace()?.spanId` |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## 非同期境界をまたぐ受け渡し {#across-async-boundaries}

子ロガーは、*参照を渡す*ことでバックグラウンドの非同期境界をまたぎます。リクエストのライフサイクル外でバックグラウンドタスクを起動する場合は、バインド済みの子ロガーをキャプチャして渡してください。

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

1 つのリクエスト内で同期的に見える呼び出しチェーンでは、`currentTrace()` と `getCurrentInvocationContext()` は `AsyncLocalStorage` を介して自動的に伝播します。

## バインドされていないルートロガーでログ出力しない {#dont-pass-the-parent-logger}

よくある間違いは、サービスやリクエストのフィールドをバインドせずにルートの `ILogger` で直接ログ出力することです。その結果、出力されるエントリに `service`、`requestId`、`userId` が含まれなくなり、インシデントのトリアージが遅くなります。コンストラクタでサービス用の子ロガーをバインドし、エントリーポイントで `getCurrentInvocationContext()` と `currentTrace()` を使ってリクエスト用の子ロガーを派生させてください。

## パフォーマンス {#performance}

子ロガーの作成は低コストです（親のバインド済みフィールドの浅いクローンになります）。子ロガーを通じたログ出力のコストは、親ロガーを通じたログ出力と同じです。

タイトなループでよく使われるパターンは次のとおりです。

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

子ロガーは一度だけ作成され、各ログ出力のコストは通常どおりです。

## アンチパターン {#anti-patterns}

- **呼び出しのたびに同じ静的な子ロガーを再作成する。** メソッド呼び出しごとに再構築するのではなく、コンストラクタで `this.log = logger.child({ service: 'X' })` を一度だけバインドしてください。
- **バインド後にバインド済みフィールドを変更する。** 子ロガーのフィールドは作成時に凍結されます。コンテキストを変更するには、新しい子ロガーを作成してください。
- **`console.log` でログ出力する。** フレームワークをバイパスするため、コンテキスト、ログレベル、トランスポートのルーティングが失われます。常に注入されたロガーを使用してください。

→ [ロギングの概要](./overview.md) に戻る。
