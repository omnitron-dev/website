---
sidebar_position: 3
id: "ja/titan/netron/middleware"
slug: "/ja/docs/titan/netron/middleware"
title: "RPC ミドルウェア"
description: "横断的関心事のための呼び出しごとのラッピング。"
locale: "ja"
canonicalId: "titan/netron/middleware"
canonicalSha256: "86e93258517c74f9"
---

# RPC ミドルウェア {#rpc-middleware}

RPC ミドルウェアは、HTTP 経由の Netron 呼び出しをラップします。サーバー側でディスパッチの前後で実行されます。認証チェック、レート制限、トレーシング、ロギング、メトリクスなど、一律に適用される横断的関心事に使用します。

ミドルウェアは **HTTP トランスポートの機能** です。パイプラインは `netron/transport/http/middleware/` に配置されており、実際の公開 API は `MiddlewarePipeline` クラス（`netron/transport/http/middleware/pipeline.ts` の `MiddlewarePipeline`）です。`INetronMiddleware` インターフェースや `netron.use()` メソッドは存在しません。永続トランスポート（WebSocket / TCP / Unix）は、このパイプラインをインスタンス化**しません**。これらはパケットディスパッチ時に、HTTP 認証ミドルウェアが使用するのと同じ呼び出し認可関数（登録済み ACL、宣言されたメソッド要件、およびオプションのデフォルト拒否）を呼び出します。呼び出しラッパーは結果として得られた権限コンテキストを受け取ります。したがって、このページのパターンは HTTP 経由でサービスを提供する場合に適用されます。（以下で使用されるトランスポート非依存の*コンテキスト*型 `NetronMiddlewareContext` は、`netron/transport/http/middleware/types.ts` の `NetronMiddlewareContext` で一度定義され、HTTP 固有の拡張によって再利用されます。）

> コンテナ解決をラップする **DI ミドルウェア** と混同しないでください。違いについては、[DI ミドルウェア](../di/middleware.md)を参照してください。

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

`ctx`（`NetronMiddlewareContext`）には次のプロパティが含まれます。

- `peer` — 呼び出しを処理する `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 呼び出される対象。
- `input` — 呼び出しの入力。`result` — 戻り値（`next()` の前後で設定されます）。
- `error` — ディスパッチで例外がスローされた場合に設定されます。
- `metadata` — 呼び出しごとのデータ用の `Map<string, unknown>`。認証コンテキストと認可ヘッダーはここに格納されます（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `signal` / `deadline` — オプションの `AbortSignal` と、`getCurrentInvocationContext()` と共有されるローカルの `performance.now()` 呼び出し期限。
- `skipRemaining` — `true` に設定すると、ステージの残りの処理を短絡（ショートサーキット）します。

HTTP 固有の `HttpMiddlewareContext` はこれを拡張し、`request`、`response`、`route`、`params`、`query`、`body`、`cookies` を追加します。

`next()` は次のミドルウェア（またはディスパッチ）を呼び出します。戻り値は `Promise<void>` であり、結果自体は返されません。代わりに `ctx.result` を読み書きしてください。

## ミドルウェアの登録 {#registering-middleware}

ミドルウェアは `Netron` ではなく、HTTP サーバーの `MiddlewarePipeline`（`httpServer.globalPipeline`）に登録します。パイプラインは次のメソッドを公開しています。

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

各登録には、オプションの `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）と `MiddlewareStage` を指定します。実際には、HTTP サーバーが独自のデフォルト（リクエスト ID、トークン抽出、`NetronAuthMiddleware`）を接続し、アプリケーションのブートストラップコードでトランスポートを構築する箇所にカスタムミドルウェアを追加します。

## ステージと実行順序 {#stages-and-order}

パイプラインは 5 つの**ステージ**（`MiddlewareStage`）で実行され、各ステージ内のミドルウェアは `priority` の順に並びます（値が小さいほど先に実行され、デフォルトは `100` です）。

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最も早いステージです。HTTP サーバーはここにリクエスト ID とトークン抽出を登録します。
- **`PRE_INVOKE`** — メソッド実行前です。認証・認可（`NetronAuthMiddleware`）、レート制限、バリデーションがここに属します。
- **`POST_INVOKE` / `POST_PROCESS`** — ディスパッチ後です。レスポンス整形、圧縮、ロギングを行います。
- **`ERROR`** — いずれかのステージで例外がスローされたときに実行されます。

より低い `priority` を指定することで、コストの高い処理の前に軽量なチェック（重いパース処理の前にレート制限のルックアップなど）を配置できます。

## カスタムミドルウェア — 計測 {#a-custom-middleware--timing}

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

Titan は、`NetronBuiltinMiddleware` および `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）で既製のミドルウェアファクトリも提供しています。

| 名前空間 | 既製のミドルウェアヘルパー |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（および `*Middleware` エイリアス） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## デコレータによるメソッド単位のポリシー {#per-method-policy-via-decorators}

`@omnitron-dev/titan/decorators` のメソッドデコレータ（`@Auth`、`@RateLimit`、`@Cache`）はミドルウェアのクラスでは**ありません**。これらはメソッドに `reflect-metadata`（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）を付与します。

- **`@Auth`（および `@Public({ auth })`）** は、Netron の HTTP 認証ミドルウェアおよび WebSocket / TCP / Unix 上のインラインディスパッチパスによって自動的に強制されます。
- **`@omnitron-dev/titan/decorators` の `@RateLimit` および `@Cache`** は、`v0.4.46` 時点ではメタデータを付与するのみであり、Netron ディスパッチャーはこれらを自動的に強制**しません**。メソッド単位のレート制限には、[`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) の `@RateLimit` または `@Auth({ policies })` 内の `BuiltInPolicies.rateLimit` を使用してください。リスナー全体のリクエスト上限については、トランスポートサーバー上で `TransportRequestLimiter` / `options.rateLimit` を構成してください。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

認可ポリシーは、`@Public` 自体にインラインで記述することもできます（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 特定のメソッドへのミドルウェアのスコープ限定 {#scoping-middleware-to-specific-methods}

`@Skip` デコレータはありません。ミドルウェアを限定（または除外）するには、`MiddlewareConfig` の登録フィルターである `services` / `methods`（文字列リストまたは `RegExp`）および `condition` を使用します。

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

組み込みの認証ミドルウェア（`createAuthMiddleware` / `NetronAuthMiddleware`）は `skipServices` / `skipMethods` オプション（`AuthMiddlewareOptions`）も受け付けます。また、任意のミドルウェアで `ctx.skipRemaining` を設定すると、そのステージの残りの処理を短絡できます（`MiddlewarePipeline` の `ctx.skipRemaining` でパイプラインによって処理されます）。

## リクエストの変更 {#modifying-the-request}

ミドルウェアは `next()` を呼び出す前に入力の正規化や派生データの注入などを行うために、`ctx.input` を変更できます。

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

変更は必要最小限に留めてください。内容に関するルールにはメソッド単位のバリデーションの方が適しています。ミドルウェアは横断的な変換（正規化、トリミング、標準形式への変換）を扱うべきです。

## レスポンスの変更 {#modifying-the-response}

`next()` はディスパッチを実行し、`ctx.result` に値を設定します。その後で結果を変換できます。

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

レスポンスエンベロープ、バージョンの付与、機密情報のマスキングなどに有用です。

## エラーの捕捉 {#error-interception}

ディスパッチ時のエラーは `next()` からの例外スローとして表面化します（また `ctx.error` にも設定されます）。一般的なパターンは次のとおりです。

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

エラーを握りつぶさないでください。ミドルウェアが抑制したエラーはサイレントエラーとなり、クライアントには実質的な結果がないまま成功レスポンスが返されてしまいます。

## アンチパターン {#anti-patterns}

- **`next()` を複数回呼び出すこと。** 結果は未定義です。チェーン内のいくつかのミドルウェアが 2 回実行され、クライアントが 2 つのレスポンスまたは不正な形式のレスポンスを受け取る可能性があります。
- **条件に基づいて `next()` をスキップすること。** メソッドをバイパスする場合は、戻り値を生成する必要があります。バイパスはキャッシュ用ミドルウェア（キャッシュされた値を返す）に適したパターンです。ガードとして使う場合は、代わりにエラーをスローしてください。
- **長時間の非同期処理。** すべてのミドルウェアは呼び出し時間を延長します。ミドルウェアは高速に保つ、または `next()` が返った後に非同期で実行するようにしてください（非同期ロギングなど）。
- **グローバル変数を介してミドルウェア間で状態を共有すること。** `ctx.metadata` を使用してください。これは呼び出しごとに分離されています。
