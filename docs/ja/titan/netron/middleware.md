---
sidebar_position: 3
id: "ja/titan/netron/middleware"
slug: "/ja/docs/titan/netron/middleware"
title: "RPC ミドルウェア"
description: "横断的関心事のための呼び出し単位のラッピング。"
locale: "ja"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# RPC ミドルウェア {#rpc-middleware}

RPC ミドルウェアは、HTTP 経由の Netron 呼び出しをラップします。サーバー側でディスパッチの前後に実行されます。認証チェック、レート制限、トレース、ロギング、メトリクスなど、均一に適用される横断的関心事にご利用ください。

ミドルウェアは**HTTP トランスポートの機能**です。パイプラインは `netron/transport/http/middleware/` にあり、実際の公開サーフェスは `MiddlewarePipeline` クラス（`netron/transport/http/middleware/pipeline.ts` の `MiddlewarePipeline`）です。`INetronMiddleware` インターフェースや `netron.use()` メソッドは存在しません。永続的トランスポート（WebSocket / TCP / Unix）はこのパイプラインをインスタンス化**しません**。代わりに、パケットのディスパッチ時に、HTTP 認証ミドルウェアが使用するのと同じ呼び出し認可関数（登録済み ACL、宣言されたメソッド要件、およびオプションのデフォルト拒否）を呼び出します。呼び出しラッパーは、結果として得られた権限コンテキストを受け取ります。そのため、このページのパターンは HTTP 経由で提供する場合に適用されます。（以下で使用するトランスポート非依存の *コンテキスト* 型 `NetronMiddlewareContext` は、`netron/transport/http/middleware/types.ts` の `NetronMiddlewareContext` で一度定義され、HTTP 固有の拡張機能によって再利用されます。）

> コンテナの解決をラップする **DI ミドルウェア**と混同しないでください。違いについては、[DI ミドルウェア](../di/middleware.md)を参照してください。

## ミドルウェア関数 {#the-middleware-function}

ミドルウェアは `handle()` を持つクラスではなく、プレーンな関数です。

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx`（`NetronMiddlewareContext`）には次の情報が含まれます。

- `peer` — 呼び出しを処理する `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 呼び出される対象。
- `input` — 呼び出しの入力。`result` — 戻り値（`next()` の前後で設定されます）。
- `error` — ディスパッチが例外をスローした場合に設定されます。
- `metadata` — 呼び出しごとのデータを格納する `Map<string, unknown>`。認証コンテキストと認可ヘッダーはここに格納されます（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `skipRemaining` — ステージの残りを短絡（ショートサーキット）させる場合に `true` を設定します。

HTTP 固有の `HttpMiddlewareContext` はこれを拡張し、`request`、`response`、`route`、`params`、`query`、`body`、`cookies` を追加します。

`next()` は次のミドルウェア（またはディスパッチ）を呼び出します。戻り値は `Promise<void>` であり、返す結果はありません。代わりに `ctx.result` を読み書きしてください。

## ミドルウェアの登録 {#registering-middleware}

ミドルウェアは `Netron` ではなく、HTTP サーバーの `MiddlewarePipeline`（`httpServer.globalPipeline`）に登録します。パイプラインは次のメソッドを公開しています。

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

各登録では、オプションの `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）と `MiddlewareStage` を受け取ります。実際には HTTP サーバーが独自のデフォルト（リクエスト ID、トークン抽出、`NetronAuthMiddleware`）を接続し、アプリのブートストラップコードがトランスポートを構築する箇所でカスタムミドルウェアを追加します。

## ステージと実行順序 {#stages-and-order}

パイプラインは 5 つの**ステージ**（`MiddlewareStage`）で実行され、ステージ内では `priority`（値が小さいほど先に実行、デフォルトは `100`）の順にミドルウェアが並べられます。

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最も早い段階です。HTTP サーバーはリクエスト ID とトークン抽出をここに登録します。
- **`PRE_INVOKE`** — メソッドの実行前です。認証/認可（`NetronAuthMiddleware`）、レート制限、バリデーションがここに該当します。
- **`POST_INVOKE` / `POST_PROCESS`** — ディスパッチ後です。レスポンスの整形、圧縮、ロギングを行います。
- **`ERROR`** — いずれかのステージで例外がスローされたときに実行されます。

負荷の低いチェック（重いパース処理の前にレート制限のルックアップを行うなど）にはより低い `priority` を指定して、高コストな処理より先に実行されるようにしてください。

## カスタムミドルウェア — タイミング計測 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan はまた、`NetronBuiltinMiddleware` および `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）に既製のミドルウェアファクトリを備えています。

| 名前空間 | 既製のミドルウェアヘルパー |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（および `*Middleware` エイリアス） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## デコレータによるメソッド単位のポリシー {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators` のメソッドデコレータ（`@Auth`、`@RateLimit`、`@Cache`）はミドルウェアクラス**ではありません**。メソッドに `reflect-metadata`（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）を付与します。

- **`@Auth`（および `@Public({ auth })`）** は、Netron の HTTP 認証ミドルウェアおよび WebSocket / TCP / Unix 上のインラインディスパッチパスによって自動的に適用されます。
- **`@omnitron-dev/titan/decorators` の `@RateLimit` と `@Cache`** は、`v0.4.43` ではメタデータを付与するのみで、Netron ディスパッチャによって自動的に適用されるわけでは**ありません**。メソッド単位のレート制限には、[`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) の `@RateLimit` または `@Auth({ policies })` 内の `BuiltInPolicies.rateLimit` を使用してください。リスナー全体のリクエストバジェットには、トランスポートサーバーで `TransportRequestLimiter` / `options.rateLimit` を設定してください。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

認可ポリシーは `@Public` 自体にインラインで記述することもできます（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 特定のメソッドへのミドルウェアのスコープ限定 {#scoping-middleware-to-specific-methods}

`@Skip` デコレータはありません。ミドルウェアを限定（または除外）するには、`MiddlewareConfig` の登録フィルターである `services` / `methods`（文字列のリストまたは `RegExp`）および `condition` を使用します。

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

組み込みの認証ミドルウェア（`createAuthMiddleware` / `NetronAuthMiddleware`）も `skipServices` / `skipMethods` オプション（`AuthMiddlewareOptions`）を受け付けます。また、どのミドルウェアも `ctx.skipRemaining` を設定することで同じステージの残りの処理を短絡できます（`MiddlewarePipeline` の `ctx.skipRemaining` によって尊重されます）。

## リクエストの変更 {#modifying-the-request}

ミドルウェアは `next()` を呼び出す前に `ctx.input` を変更できます。たとえば、入力の正規化や派生データの注入などを行えます。

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

変更は控えめに行ってください。内容のルールにはメソッド単位のバリデーションが適しており、ミドルウェアは横断的な変換（正規化、トリミング、正規形式への変換）を扱うべきです。

## レスポンスの変更 {#modifying-the-response}

`next()` はディスパッチを実行して `ctx.result` に値を格納します。その後で変換を行います。

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

レスポンスエンベロープ、バージョンの付与、機密情報のマスク（リダクション）などに便利です。

## エラーのインターセプト {#error-interception}

ディスパッチエラーは `next()` からのスローとして表面化します（また `ctx.error` にも設定されます）。一般的なパターンは次のとおりです。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

エラーの握りつぶしは避けてください。ミドルウェアが抑制したエラーはサイレント障害となり、クライアントは実質的な結果がないまま成功レスポンスを受け取ることになります。

## アンチパターン {#anti-patterns}

- **`next()` を複数回呼び出すこと。** 結果は未定義になります。チェーン内の一部のミドルウェアが 2 回実行され、クライアントが 2 つのレスポンスまたは不正な形式のレスポンスを受け取る可能性があります。
- **条件に基づいて `next()` をスキップすること。** メソッドをバイパスする場合は、戻り値を生成する必要があります。バイパスはキャッシュミドルウェア（キャッシュされた値を返す）には適切なパターンですが、ガードには代わりにエラーをスローしてください。
- **長時間実行される非同期処理。** すべてのミドルウェアは呼び出し時間を延長します。ミドルウェアは高速に保つ、または `next()` が返った後に非同期で実行してください（非同期ロギングなど）。
- **グローバル変数を使用してミドルウェア間で状態を共有すること。** 代わりに `ctx.metadata` を使用してください。呼び出しごとに分離されています。
