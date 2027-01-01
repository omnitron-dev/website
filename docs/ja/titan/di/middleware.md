---
sidebar_position: 7
id: "ja/titan/di/middleware"
slug: "/ja/docs/titan/di/middleware"
title: "DI ミドルウェア"
description: "コンテナの解決処理そのものをラップします — リトライ、キャッシング、レート制限、サーキットブレーカー、ロギング、バリデーション、トランザクション。"
locale: "ja"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# DI ミドルウェア {#di-middleware}

DI ミドルウェアは**コンテナの解決（resolution）**をラップします。メソッドの呼び出し時ではなく、インスタンスの構築時に実行されます。プロバイダーのメソッドがどのように呼び出されるかではなく、プロバイダーがどのように構築されるかに対して横断的な振る舞いを追加したい場合に使用します。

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

> **DI ミドルウェア ≠ Netron ミドルウェア** このページではプロバイダーの解決処理をラップする方法を説明します。呼び出しごとの RPC ディスパッチをラップする方法については、[Netron ミドルウェア](../netron/middleware.md)を参照してください。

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

`context` には以下の情報が含まれます。

- `token` — 解決対象のトークンです。
- `scope` — 現在の解決スコープです。
- `parent` — この解決をトリガーした親の解決です（深さや循環参照の追跡に使用されます）。

`next()` はプロバイダーを解決します。必ず 1 回だけ呼び出し、その戻り値を返してください。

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
| `LoggingMiddleware`        | すべての解決処理と所要時間をログに記録します（`createNullLogger()` を使用するため、カスタムのロギングミドルウェアで置き換えない限り出力されません） |
| `CachingMiddleware`        | `(container as any).__middlewareCache` に `Map` が設定されている場合、解決されたインスタンスをトークン名でキャッシュします（未設定の場合は何もしません） |
| `RateLimitMiddleware`      | しきい値を超えた解決リクエストを拒否します（**非同期** — `resolveAsync()` が必要です） |
| `ValidationMiddleware`     | 解決されたインスタンスをスキーマに対して検証します        |
| `TransactionMiddleware`    | 解決処理をトランザクション内でラップします（DB 対応コンテキスト向け） |
| `CircuitBreakerMiddleware` | 連続して解決に失敗した後にサーキットをオープンします      |

これらには 2 種類の形態があります。`LoggingMiddleware`、`CachingMiddleware`、`RetryMiddleware`、`ValidationMiddleware`、`TransactionMiddleware` は**事前構築済みのミドルウェアオブジェクト**（`export const … = createMiddleware(…)`）であるため、そのまま追加できます。一方、`CircuitBreakerMiddleware` と `RateLimitMiddleware` は**クラス**であるため、`new` を使ってインスタンス化する必要があります（例: `new RateLimitMiddleware(100, 60000)`）。

## ミドルウェアの適用 {#applying-middleware}

ミドルウェアは `container.addMiddleware()` を使って 1 つずつ追加します。このメソッドはメソッドチェーン用にコンテナ自身を返します。

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **同期ミドルウェアと非同期ミドルウェア:** `execute` 関数が `Promise` を返すミドルウェア（`RateLimitMiddleware` および任意の `async` カスタムミドルウェアを含む）は、`await container.resolveAsync(token)` でのみ実行できます。非同期ミドルウェアが登録されている状態で同期的な `container.resolve(token)` を呼び出すと、`TitanError('Middleware async/sync mismatch: ...')` がスローされます。呼び出し元が `container.resolve()` を使用する場合は、同期的な `execute` 関数を記述してください。

実行順序は各ミドルウェアの `priority` フィールドによって制御され（値が大きいほど先に実行されます）、コンテナは追加時にソートを行います。配列の挿入順による順序付けは行われないため、順序が重要な場合は `priority` を明示的に設定してください。

## `createMiddleware` によるカスタムミドルウェア {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

`composeMiddleware(...middlewares)` は可変長引数としてミドルウェアを受け取り、それらを連鎖させる単一のミドルウェアを生成します。関連するミドルウェアを 1 つの単位としてまとめ、1 回の `addMiddleware()` 呼び出しでまとめて登録したい場合に便利です。なお、`composeMiddleware` は常に **`async`** ミドルウェアを返します。そのため、コンテナに追加した後は、呼び出し元は `await container.resolveAsync(token)` を使ってトークンを解決する必要があります（同期的な `container.resolve()` を呼び出すと `Middleware async/sync mismatch` がスローされます）。

`MiddlewarePipeline` は実行を制御するクラスです。コンテナは内部でこれを生成しますが、ミドルウェアを単独でテストする必要がある場合は、ご自身でインスタンスを構築することもできます。

## 条件付き実行 {#conditional-execution}

ミドルウェアは `condition` を指定することで、解決ごとに実行をオプトアウトできます。

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)` が false を返した場合、その解決ではミドルウェアがスキップされ、`next()` が直接実行されます。

## トークン単位のミドルウェア {#per-token-middleware}

Nexus には、ミドルウェアコンストラクタ上の組み込み `tokens` フィルターも、プロバイダー定義上の `middleware:` フィールドもありません。上記の例のように、`condition: (ctx) => ctx.token === MY_TOKEN`（または `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`）を使用して、ミドルウェアの適用対象を特定のトークンに限定してください。

## DI ミドルウェアを作成すべきケース {#when-to-write-di-middleware}

カスタムの DI ミドルウェアが必要になるケースは*稀*です。ほとんどの場合は組み込みミドルウェアで十分です。以下のような場合にのみ独自に作成してください。

- **プロジェクト固有のテレメトリ** — 組み込みミドルウェアが対応していないメトリクスバックエンドへデータを送信する場合。
- **横断的なバリデーション** — 解決されたすべてのプロバイダーがスキーマに一致することをアサートする場合。
- **トレーシングの計装** — すべての解決処理にスパンを付与する場合。
- **テスト専用ミドルウェア** — テストのアサーション用に解決グラフをキャプチャする場合。

ほとんどのアプリケーションコードでは、DI ミドルウェアはまったく必要ありません。

## アンチパターン {#anti-patterns}

- **DI ミドルウェアにビジネスロジックを入れること。** DI ミドルウェアは呼び出しごとではなく構築時に実行されます。メソッド呼び出しに関する関心事は Netron ミドルウェアに記述してください。
- **ミドルウェア内で副作用を起こすこと。** ミドルウェアは処理の観測やデコレートを行うべきであり、アプリケーションの状態を変更すべきではありません。追加のプロバイダーを登録するようなミドルウェアはアンチパターンの兆候です。
- **`onStart` に置くべき非同期処理を行うこと。** 重いセットアップ処理は、フレームワークが順序を制御できるライフサイクルフックに配置してください。
