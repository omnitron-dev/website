---
sidebar_position: 3
id: "ja/titan/netron/middleware"
slug: "/ja/docs/titan/netron/middleware"
title: "RPC ミドルウェア"
description: "横断的関心事のための呼び出しごとのラッピング。"
locale: "ja"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# RPC ミドルウェア {#rpc-middleware}

RPC ミドルウェアは、HTTP 経由の Netron 呼び出しをラップします。サーバー側のディスパッチ周辺で実行され、認証チェック、レート制限、トレーシング、ロギング、メトリクスといった一律に適用される横断的関心事に使用します。

ミドルウェアは **HTTP トランスポートの機能** です。パイプラインは `netron/transport/http/middleware/` にあり、実際のサーフェスは `MiddlewarePipeline` クラス（`netron/transport/http/middleware/pipeline.ts` の `MiddlewarePipeline`）です。`INetronMiddleware` インターフェースや `netron.use()` メソッドは存在しません。永続トランスポート（WebSocket / TCP / Unix）はこのパイプラインをインスタンス化**しません**。代わりに、パケットディスパッチ時に HTTP 認証ミドルウェアと同じ呼び出し認可関数を呼び出します（登録済みの ACL、宣言されたメソッド要件、およびオプションのデフォルト拒否を使用）。呼び出しラッパーは、その結果得られた権限コンテキストを受け取ります。したがって、このページで説明するパターンは HTTP 経由で提供する場合に適用されます。（以下で使用されるトランスポート非依存の *コンテキスト* 型 `NetronMiddlewareContext` は、`netron/transport/http/middleware/types.ts` の `NetronMiddlewareContext` で一度定義され、HTTP 固有の拡張によって再利用されます。）

> コンテナ解決をラップする **DI ミドルウェア** と混同しないでください。違いについては [DI ミドルウェア](../di/middleware.md) を参照してください。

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

`ctx`（`NetronMiddlewareContext`）には以下が含まれます。

- `peer` — 呼び出しを処理する `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 呼び出される対象。
- `input` — 呼び出しの入力。`result` — 戻り値（`next()` の前後で設定）。
- `error` — ディスパッチで例外がスローされた場合に設定。
- `metadata` — 呼び出しごとのデータを格納する `Map<string, unknown>`。認証コンテキストと認可ヘッダーはここに格納されます（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `skipRemaining` — ステージの残りをショートサーキットする場合は `true` を設定します。

HTTP 固有の `HttpMiddlewareContext` はこれを拡張し、`request`、`response`、`route`、`params`、`query`、`body`、`cookies` を持ちます。

`next()` は次のミドルウェア（またはディスパッチ）を呼び出します。戻り値は `Promise<void>` であり、返すべき結果はありません。代わりに `ctx.result` を読み書きしてください。

## ミドルウェアの登録 {#registering-middleware}

ミドルウェアは `Netron` ではなく、HTTP サーバーの `MiddlewarePipeline` に登録します。パイプラインは次の API を公開しています。

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

各登録では、オプションの `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）と `MiddlewareStage` を指定します。実際には、HTTP サーバーは自身のデフォルト（リクエスト ID、トークン抽出、`NetronAuthMiddleware`）を接続し、アプリケーションのブートストラップコードがトランスポートを構築する箇所でカスタムミドルウェアを追加します。

## ステージと実行順序 {#stages-and-order}

パイプラインは 5 つの **ステージ**（`MiddlewareStage`）で実行され、各ステージ内では `priority` の順にミドルウェアが並びます（値が小さいほど先に実行され、デフォルトは `100` です）。

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最も早い段階です。HTTP サーバーはここにリクエスト ID とトークン抽出を登録します。
- **`PRE_INVOKE`** — メソッド実行前です。認証/認可（`NetronAuthMiddleware`）、レート制限、バリデーションはここに属します。
- **`POST_INVOKE` / `POST_PROCESS`** — ディスパッチ後です。レスポンス整形、圧縮、ロギングを行います。
- **`ERROR`** — ステージが例外をスローしたときに実行されます。

低い `priority` を指定することで、コストの高いチェックの前に軽いチェック（重いパースの前にレート制限のルックアップなど）を配置できます。

## カスタムミドルウェア — 計測 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan は `NetronBuiltinMiddleware` および `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）で既製のミドルウェアファクトリも提供しています。

| 名前空間 | 既製のミドルウェアヘルパー |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## デコレーターによるメソッドごとのポリシー {#per-method-policy-via-decorators}

メソッドデコレーター（`@Auth`、`@RateLimit`、`@Cache`）はミドルウェアクラス**ではありません**。メソッドに `reflect-metadata` を付与します（`decorators/core.ts` の `:805`、`:822` にある `Auth` デコレーターが `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE` を格納します）。認証ミドルウェア（および WS/TCP 上のインラインディスパッチパス）がそのメタデータを読み取り、ポリシーを適用します。

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

同じポリシーを `@Public` 自体にインラインで表現することもできます（`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`）。独立したデコレーターは、関心事を視覚的に分離するためだけのものです。

いずれの方法でも、適用はパイプラインの認証/レート制限ステップの*内部*（または WS/TCP 上のインライン）で実行されます。メソッドごとに別のミドルウェアインスタンスが生成されるわけではありません。グローバルなステップが重い処理（トークン検証、ユーザー解決）を担い、デコレーターのメタデータが具体的なポリシーを提供します。

## 特定メソッドへのミドルウェア適用範囲の限定 {#scoping-middleware-to-specific-methods}

`@Skip` デコレーターはありません。ミドルウェアを限定（または除外）するには、`MiddlewareConfig` の登録フィルターである `services` / `methods`（文字列リストまたは `RegExp`）および `condition` を使用します。

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

組み込みの認証ミドルウェア（`createAuthMiddleware` / `NetronAuthMiddleware`）も `skipServices` / `skipMethods` オプション（`AuthMiddlewareOptions`）を受け付けます。また、どのミドルウェアも `ctx.skipRemaining` を設定することでそのステージの残りをショートサーキットできます（`MiddlewarePipeline` の `ctx.skipRemaining` で処理されます）。

## リクエストの変更 {#modifying-the-request}

ミドルウェアは `next()` を呼び出す前に `ctx.input` を変更できます（たとえば入力の正規化や派生データの注入など）。

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

変更は必要最小限にとどめてください。内容に関するルールにはメソッドごとのバリデーションのほうが適しており、ミドルウェアでは横断的な変換（正規化、トリミング、標準形式への変換）を扱うべきです。

## レスポンスの変更 {#modifying-the-response}

`next()` はディスパッチを実行して `ctx.result` に値を設定するため、その後に結果を変換できます。

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

レスポンスエンベロープの付与、バージョンの記録、機密情報のマスキングなどに便利です。

## エラーのインターセプト {#error-interception}

ディスパッチエラーは `next()` からのスローとして表面化します（`ctx.error` にも設定されます）。一般的なパターンは次のとおりです。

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

エラーを握りつぶさないでください。ミドルウェアが抑制したエラーはサイレントフェイルとなり、クライアントには実質的な結果のない成功レスポンスが返されてしまいます。

## アンチパターン {#anti-patterns}

- **`next()` を複数回呼び出す。** 結果は未定義になります。チェーン内の一部のミドルウェアが 2 回実行され、クライアントが 2 つのレスポンスや不正なレスポンスを受け取る可能性があります。
- **条件に基づいて `next()` をスキップする。** メソッドをバイパスする場合は、必ず戻り値を生成する必要があります。バイパスはキャッシュミドルウェア（キャッシュ値を返す）に適したパターンであり、ガードの場合は代わりにエラーをスローしてください。
- **時間のかかる非同期処理。** すべてのミドルウェアは呼び出し時間を延ばします。ミドルウェアは高速に保つか、`next()` が返った後に非同期で実行してください（非同期ロギングなど）。
- **グローバル変数でミドルウェア間の状態を共有する。** `ctx.metadata` を使用してください。呼び出しごとに独立して分離されています。
