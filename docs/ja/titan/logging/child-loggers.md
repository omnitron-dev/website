---
sidebar_position: 4
id: "ja/titan/logging/child-loggers"
slug: "/ja/docs/titan/logging/child-loggers"
title: "子ロガー"
description: "サービス、リクエスト、トレースなどのコンテキストをロガーインスタンスにバインドします。"
locale: "ja"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# 子ロガー {#child-loggers}

子ロガーとは、追加のコンテキストがバインドされたロガーのことです。子ロガーを通じて出力されるすべてのログ行には、バインドされたフィールドが自動的に付与されます。

これは、すべての呼び出し箇所で同じ情報を繰り返すことなく、呼び出しごとやリクエストごとのフィールドを追加するための適切な方法です。

## 子ロガーの作成 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

子ロガーはバインドされたフィールドを永続的に保持します。ヘルパー関数や他のサービス、キューハンドラーなどにそのまま渡せば、それを通じて出力されるすべてのログ行が同じコンテキストを持つようになります。

## サービス単位のバインディング（自動） {#per-service-binding-automatic}

`@Service` クラスにインジェクトされるすべての `LoggerService` は、自動的に `service: <ClassName>` がバインドされた子ロガーになっています。

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

これを手動で設定する必要はありません。フレームワークが自動的に接続します。

## コンテキストによる呼び出し単位のバインディング {#per-call-binding-via-context}

Netron の呼び出しでは、`NetronContext` 内でリクエストスコープのロガーを利用できます。このロガーには、あらかじめ以下のフィールドがバインドされています。

| フィールド | 取得元 |
| --------------- | --------------------------------------- |
| `service` | サービス識別子 |
| `method` | 呼び出されているメソッド |
| `traceId` | トレースコンテキスト |
| `spanId` | トレースコンテキスト |
| `requestId` | 呼び出しごとに生成 |
| `userId` | 認証コンテキスト（認証済みの場合） |

`@Context()` 経由で利用します。

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

このメソッドから出力されるすべてのログ行にはリクエストコンテキストが付与されるため、手動で引き回す必要はありません。

## 非同期境界をまたぐ場合 {#across-async-boundaries}

子ロガーは*参照を渡す*ことで非同期境界をまたぎます。（トレースコンテキストとは異なり）`AsyncLocalStorage` を介して自動的には伝播しません。バックグラウンドタスクを起動する場合は、ロガーを渡してください。

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

引数として渡すのが煩雑な深い呼び出しチェーンで伝播させるには、トレース連携を使用してください。ログ行には、アクティブなトレースコンテキストの `traceId` と `spanId` が自動的に付与されます。

## 親ロガーを渡さない {#dont-pass-the-parent-logger}

よくある間違いは次のとおりです。

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

代わりに `@Context()` をインジェクトして `ctx.logger` を使用してください。親の `this.logger` には呼び出しごとのコンテキストが含まれません。

## パフォーマンス {#performance}

子ロガーの作成は低コストです（親のバインド済みフィールドの浅いクローンにすぎません）。子ロガーを通じたロギングのコストは、親ロガーを通じた場合と同じです。

タイトなループでよく使われるパターンは次のとおりです。

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

子ロガーの作成は 1 回だけで、各ログ出力は通常のコストで済みます。

## アンチパターン {#anti-patterns}

- **呼び出しごとに同じ子ロガーを再作成する。** 至るところで `this.logger.child({ service: 'X' })` と書いているなら、それは `@Context()` がすでに提供している機能です。
- **バインド後にバインド済みフィールドを変更する。** 子ロガーのフィールドは作成時に凍結されます。コンテキストを変更するには、新しい子ロガーを作成してください。
- **`console.log` でロギングする。** フレームワークをバイパスしてしまい、コンテキストもログレベルもトランスポートのルーティングも適用されません。常にインジェクトされたロガーを使用してください。

→ [ロギングの概要](./overview.md) に戻る。
