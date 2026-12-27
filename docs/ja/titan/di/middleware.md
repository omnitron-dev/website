---
sidebar_position: 7
id: "ja/titan/di/middleware"
slug: "/ja/docs/titan/di/middleware"
title: "DI ミドルウェア"
description: "コンテナ解決そのものをラップします — リトライ、キャッシュ、レート制限、サーキットブレーカー、ロギング、バリデーション、トランザクション。"
locale: "ja"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# DI ミドルウェア {#di-middleware}

DI ミドルウェアは**コンテナ解決**をラップします。これはメソッド呼び出し時ではなく、構築時に実行されます。プロバイダーのメソッドがどのように呼び出されるかではなく、プロバイダーがどのように構築されるかに対して横断的な振る舞いを追加するために使用します。

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **DI ミドルウェア ≠ Netron ミドルウェア。** このページではプロバイダーの解決をラップする方法を扱います。呼び出しごとの RPC ディスパッチをラップする方法については、[Netron ミドルウェア](../netron/middleware.md)をご覧ください。

## `Middleware` インターフェース {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` には以下が含まれます：

- `token` — 解決対象のトークン。
- `scope` — 現在の解決スコープ。
- `parent` — この解決をトリガーした親の解決（深度および循環の追跡）。

`next()` はプロバイダーを解決します。必ず 1 回だけ呼び出し、その値を返してください。

## 組み込みミドルウェア {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| ミドルウェア               | 目的                                                      |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | 構築時に例外がスローされた場合にリトライします            |
| `LoggingMiddleware`        | すべての解決と所要時間をログに記録します                  |
| `CachingMiddleware`        | トークン + コンテキストごとに解決済みインスタンスをキャッシュします |
| `RateLimitMiddleware`      | しきい値を超える解決を拒否します                          |
| `ValidationMiddleware`     | 解決済みインスタンスをスキーマに対して検証します          |
| `TransactionMiddleware`    | トランザクション内で解決をラップします（DB 対応コンテキスト） |
| `CircuitBreakerMiddleware` | 解決が連続して失敗した後にサーキットを開きます            |

これらには 2 つの形式があります。`LoggingMiddleware`、`CachingMiddleware`、`RetryMiddleware`、`ValidationMiddleware`、および `TransactionMiddleware` は**構築済みのミドルウェアオブジェクト**（`export const … = createMiddleware(…)`）であり、そのまま追加できます。`CircuitBreakerMiddleware` と `RateLimitMiddleware` は**クラス**であり、`new` を使ってインスタンス化します（例：`new RateLimitMiddleware(100, 60000)`）。

## ミドルウェアの適用 {#applying-middleware}

ミドルウェアは `container.addMiddleware()` を通じて 1 つずつ追加します。このメソッドはチェーン呼び出しができるようコンテナを返します：

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

実行順序は各ミドルウェアの `priority` フィールドによって制御され（高い優先度のものから先に実行されます）、コンテナは挿入時にソートを行います。配列の位置による順序付けはないため、順序が重要な場合は `priority` を明示的に設定してください。

## `createMiddleware` によるカスタムミドルウェア {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## ミドルウェアの合成 {#composing-middleware}

`composeMiddleware(...middlewares)` はミドルウェアを可変長引数として受け取り、それらをチェーンした単一のミドルウェアを生成します。関連するミドルウェアを 1 つの単位にグループ化し、1 回の `addMiddleware()` 呼び出しで合成ミドルウェアを追加したい場合に便利です。

`MiddlewarePipeline` は実行を制御するクラスです。コンテナは内部的にこれを作成しますが、ミドルウェアを単独でテストする必要がある場合は自分でインスタンス化することもできます。

## 条件付き実行 {#conditional-execution}

ミドルウェアは `condition` を使用して解決ごとに実行をオプトアウトできます：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)` が false を返すと、その解決ではミドルウェアがスキップされ、`next()` が直接実行されます。

## トークンごとのミドルウェア {#per-token-middleware}

一部のミドルウェアスイートはトークンごとの適用をサポートしています。特定の組み込みミドルウェアが `tokens` フィルターを受け入れるかどうか、およびプロバイダー定義に `middleware:` フィールドがあるかどうかを確認してください。正確なインターフェースは各ミドルウェアによって異なり、それぞれのソースコード内にドキュメント化されています。

## DI ミドルウェアを書くべきケース {#when-to-write-di-middleware}

カスタムの DI ミドルウェアが必要になることは*まれ*です。ほとんどのケースは組み込みミドルウェアでカバーできます。以下のような要件がある場合に独自のミドルウェアを作成してください：

- **プロジェクト固有のテレメトリ** — 組み込みミドルウェアが対応していないメトリクスバックエンドへデータを送信したい場合。
- **横断的なバリデーション** — 解決されるすべてのプロバイダーがスキーマに一致することをアサートしたい場合。
- **トレーシングの計装** — すべての解決にスパンをアタッチしたい場合。
- **テスト専用のミドルウェア** — テストのアサーション用に解決グラフをキャプチャしたい場合。

ほとんどのアプリケーションコードでは、DI ミドルウェアはまったく必要ありません。

## アンチパターン {#anti-patterns}

- **DI ミドルウェアにビジネスロジックを記述すること。** DI ミドルウェアは呼び出しごとではなく構築時に実行されます。メソッド呼び出しに関する関心事は Netron ミドルウェアに配置してください。
- **ミドルウェア内での副作用。** ミドルウェアは監視や装飾を行うべきであり、アプリケーションの状態を変更すべきではありません。さらにプロバイダーを登録するようなミドルウェアはアンチパターンの兆候です。
- **`onStart` に配置すべき非同期処理を行うこと。** 重いセットアップ処理は、フレームワークが順序を制御できるライフサイクルフックに配置してください。
