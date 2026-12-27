---
sidebar_position: 3
id: "ja/titan/netron/middleware"
slug: "/ja/docs/titan/netron/middleware"
title: "RPC ミドルウェア"
description: "横断的関心事のための呼び出し単位のラッピング。"
locale: "ja"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# RPC ミドルウェア {#rpc-middleware}

RPC ミドルウェアは HTTP 経由の Netron 呼び出しをラップします。サーバー側のディスパッチ周辺で実行され、認証チェック、レート制限、トレーシング、ロギング、メトリクスなど、全体に一律適用される横断的関心事に使用します。

ミドルウェアは **HTTP トランスポートの機能** です。パイプラインは `netron/transport/http/middleware/` にあり、実際の公開サーフェスは `MiddlewarePipeline` クラス（`netron/transport/http/middleware/pipeline.ts` の `MiddlewarePipeline`）です。`INetronMiddleware` インターフェースや `netron.use()` メソッドは存在しません。永続トランスポート（WebSocket / TCP / Unix）は、このパイプラインをインスタンス化 **しません**。これらのトランスポートは、パケットディスパッチ時に HTTP 認証ミドルウェアと同じ呼び出し認可関数（登録済み ACL、宣言されたメソッド要件、および任意のデフォルト拒否）を呼び出します。呼び出しラッパーは、その結果として得られる権限コンテキストを受け取ります。したがって、このページで紹介するパターンは HTTP 経由で提供する際に適用されます。（以下で使用するトランスポート非依存の *コンテキスト* 型 `NetronMiddlewareContext` は、`netron/transport/http/middleware/types.ts` の `NetronMiddlewareContext` で一度定義され、HTTP 固有の拡張で再利用されます。）

> コンテナの解決をラップする **DI ミドルウェア** と混同しないでください。違いについては [DI ミドルウェア](../di/middleware.md) を参照してください。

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
- `serviceName` / `methodName` — 呼び出されるサービス名とメソッド名。
- `input` — 呼び出しの入力。`result` — 戻り値（`next()` の前後で設定されます）。
- `error` — ディスパッチが例外をスローした場合に設定されます。
- `metadata` — 呼び出しごとのデータを格納する `Map<string, unknown>`。認証コンテキストと認可ヘッダーはここに格納されます（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `skipRemaining` — ステージの残りを短絡（ショートサーキット）させる場合に `true` を設定します。

HTTP 固有の `HttpMiddlewareContext` はこれを拡張し、`request`、`response`、`route`、`params`、`query`、`body`、`cookies` を持ちます。

`next()` は次のミドルウェア（またはディスパッチ）を呼び出します。戻り値は `Promise<void>` であり、返される結果値はありません。代わりに `ctx.result` を読み書きしてください。

## ミドルウェアの登録 {#registering-middleware}

ミドルウェアは `Netron` ではなく、HTTP サーバーの `MiddlewarePipeline` に登録します。パイプラインは以下の API を公開しています。

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

各登録では、任意の `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）と `MiddlewareStage` を指定します。実際には、HTTP サーバーが独自のデフォルト（リクエスト ID、トークン抽出、`NetronAuthMiddleware`）を組み込み、アプリケーションのブートストラップコードがトランスポートを構築する箇所でカスタムミドルウェアを追加します。

## ステージと順序 {#stages-and-order}

パイプラインは 5 つの **ステージ**（`MiddlewareStage`）で実行され、各ステージ内では `priority` 順に実行されます（小さい値が先に実行され、デフォルトは `100` です）。

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最も早い段階です。HTTP サーバーはここにリクエスト ID やトークン抽出を登録します。
- **`PRE_INVOKE`** — メソッド実行前です。認証・認可（`NetronAuthMiddleware`）、レート制限、バリデーションはここに属します。
- **`POST_INVOKE` / `POST_PROCESS`** — ディスパッチ後です。レスポンス整形、圧縮、ロギングを行います。
- **`ERROR`** — いずれかのステージが例外をスローしたときに実行されます。

より小さい `priority` を指定して、コストの低いチェック（重いパース処理の前にレート制限のルックアップなど）を高コストな処理より先に配置してください。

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

Titan はまた、`NetronBuiltinMiddleware`（メトリクス、ロギング、サーキットブレーカー、リトライ、キャッシュなど）および `HttpBuiltinMiddleware`（CORS、圧縮、ボディパース、セキュリティヘッダー）に既製のファクトリも同梱しています。

## デコレーターによるメソッド単位のポリシー {#per-method-policy-via-decorators}

メソッドデコレーター（`@Auth`、`@RateLimit`、`@Cache`）はミドルウェアクラスでは **ありません**。これらはメソッドに `reflect-metadata` を付与します（`decorators/core.ts` の `:805`、`:822` にある `Auth` デコレーターが `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE` を格納します）。認証ミドルウェア（および WS/TCP 上のインラインディスパッチパス）がそのメタデータを読み取り、ポリシーを強制します。

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

同じポリシーは `@Public` 自体にインラインで記述することもできます（`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`）。独立したデコレーターは、関心事を視覚的に分離するためのものです。

いずれの方法でも、強制処理はパイプラインの認証・レート制限ステップの *内部*（または WS/TCP 上のインライン）で実行され、メソッド単位のミドルウェアインスタンスが別途作られるわけではありません。グローバルなステップが重い処理（トークンの検証、ユーザーの解決）を担当し、デコレーターのメタデータが具体的なポリシーを提供します。

## 特定メソッドへのミドルウェアのスコープ設定 {#scoping-middleware-to-specific-methods}

`@Skip` デコレーターは存在しません。ミドルウェアを限定（または除外）するには、`MiddlewareConfig` の登録フィルター（`services` / `methods`（文字列リストまたは `RegExp`）および `condition`）を使用します。

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

組み込みの認証ミドルウェア（`createAuthMiddleware` / `NetronAuthMiddleware`）は `skipServices` / `skipMethods` オプション（`AuthMiddlewareOptions`）も受け付けます。また、どのミドルウェアでも `ctx.skipRemaining` を設定することで、そのステージの残りの処理を短絡できます（`MiddlewarePipeline` の `ctx.skipRemaining` で処理されます）。

## リクエストの変更 {#modifying-the-request}

ミドルウェアは `next()` を呼び出す前に `ctx.input` を変更できます。たとえば、入力の正規化や派生データの注入などに使用します。

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

変更は控えめに行ってください。内容のルールにはメソッド単位のバリデーションが適しており、ミドルウェアでは横断的な変換（正規化、トリミング、標準形式への変換）を扱うべきです。

## レスポンスの変更 {#modifying-the-response}

`next()` はディスパッチを実行して `ctx.result` を設定するため、その後に結果を変換します。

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

ディスパッチのエラーは `next()` からの例外スローとして表面化します（同時に `ctx.error` にも設定されます）。一般的なパターンは次のとおりです。

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

エラーを握りつぶさないようにしてください。ミドルウェアで抑制されたエラーはサイレントな障害となり、クライアントには実際の結果がないにもかかわらず成功レスポンスが返ってしまいます。

## アンチパターン {#anti-patterns}

- **`next()` を複数回呼び出す。** 結果は未定義になります。チェーン内の一部のミドルウェアが 2 回実行され、クライアントが 2 つのレスポンスまたは不正なレスポンスを受け取る可能性があります。
- **条件に基づいて `next()` をスキップする。** メソッドをバイパスする場合は、戻り値を生成する必要があります。バイパスはキャッシュ用ミドルウェア（キャッシュ済みの値を返す）には適切なパターンですが、ガード用途では代わりにエラーをスローしてください。
- **長時間の非同期処理。** すべてのミドルウェアは呼び出し時間を延長させます。ミドルウェアは高速に保つか、`next()` が返った後に非同期で実行してください（非同期ロギングなど）。
- **グローバル変数経由でミドルウェア間の状態を共有する。** `ctx.metadata` を使用してください。呼び出しごとに分離されています。
